#!/usr/bin/env node
/* eslint-disable no-console */

/**
 * Deploys the application to a Proxmox LXC.
 *
 * It builds a file tree, ships it over SSH, and restarts a systemd unit.
 *
 * It deliberately ships NO secrets. `secret-key`, the two `.pem` files and the
 * environment file live on the target and are managed separately. A deploy that
 * carried them would turn every deploy into a secret-handling event.
 *
 * It also keeps the target's Node on `.node-version`. Installing Node needs root,
 * so the deploy account runs one root-owned helper through sudo, and only when the
 * versions differ. The helper and its sudoers rule come from
 * proxmox/scripts/provision-calendar-puzzle.sh in the network repository.
 * After the service is healthy, the same helper removes every Node version but the
 * active one.
 */

import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import {
    APP_DIR,
    ENVIRONMENTS,
    SERVICE_NAME,
    SERVICE_PORT,
    proxmoxHost,
    publicUrl,
    sshDestination,
    sshOptions
} from "./proxmox-hosts.mjs";

/** Everything the service needs at runtime. Nothing here is secret. */
const PAYLOAD = ["dist", "build", "package.json", "package-lock.json", ".npmrc", "src/server/db/migrations"];

const REMOTE_ARCHIVE = "/tmp/calendar-puzzle-payload.tar.gz";

/** Root-owned helper on the target. The deploy account may run it through sudo. */
const INSTALL_NODE = "/usr/local/sbin/install-node";

const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;

// npm is a .cmd shim on Windows. Node refuses to spawn a .cmd without a shell
// (the CVE-2024-27980 fix), so the npm calls opt into one. The arguments are
// fixed literals below, never interpolated input.
// Passing an args array alongside shell:true is deprecated (DEP0190), so on Windows
// the whole invocation goes as one already-safe string. These arguments are fixed
// literals defined in this file, never interpolated input.
/**
 * Windows has two tars and which one is on PATH depends on the shell.
 *
 * GNU tar (Git Bash) reads "C:\..." as host:path and tries to connect to a host
 * called "C", so it needs --force-local. bsdtar (C:\Windows\System32\tar.exe)
 * handles the drive letter natively and REJECTS --force-local outright.
 *
 * So the flag cannot be chosen from the platform alone. Ask the tar that is
 * actually on PATH whether it accepts the flag.
 */
const tarFlags = () => {
    if (process.platform !== "win32") {
        return [];
    }
    const probe = spawnSync("tar", ["--force-local", "--version"], { stdio: "ignore" });
    return probe.status === 0 ? ["--force-local"] : [];
};

const runNpm = (args) =>
    process.platform === "win32"
        ? run(`npm ${args.join(" ")}`, [], { shell: true })
        : run("npm", args);

const printUsageAndExit = () => {
    console.error("Usage: node scripts/deploy-proxmox.mjs --env <dev|production> [--skip-tests]");
    console.error("  --env <dev|production>   Target environment");
    console.error("  --skip-tests             Skip the test gate. Use only to retry a failed ship.");
    process.exit(1);
};

const step = (message) => console.log(`\n==> ${message}`);

/** Runs a command, streaming its output. Exits the process if it fails. */
const run = (command, args, { allowFailure = false, shell = false, stdin = "inherit" } = {}) => {
    const result = spawnSync(command, args, { stdio: [stdin, "inherit", "inherit"], shell });
    if (result.error) {
        console.error(`Error running ${command}: ${result.error.message}`);
        process.exit(1);
    }
    if (result.status !== 0 && !allowFailure) {
        console.error(`Error: ${command} exited with code ${result.status}`);
        process.exit(1);
    }
    return result.status;
};

/**
 * Wraps a string in POSIX single quotes so the remote shell sees it as one word.
 * ssh joins its trailing arguments with spaces and hands the result to the remote
 * shell, so an unquoted script would be re-split there.
 */
const shellQuote = (value) => `'${value.split("'").join("'\\''")}'`;

/** The remote invocation, as ONE argument. A login shell is required: /opt/node/bin
 * reaches PATH through /etc/profile.d, which a non-login ssh shell never sources. */
const remoteCommand = (script) => `bash -lc ${shellQuote(script)}`;

/**
 * Runs ssh with its output streamed and NO stdin. Given the terminal as stdin, ssh on
 * Windows can finish the remote command and then sit until Enter is pressed. Nothing
 * here needs input: BatchMode never prompts, and every sudo call is `sudo -n`.
 */
const runSsh = (args, options) => run("ssh", args, { ...options, stdin: "ignore" });

/** Runs a command on the target through a LOGIN shell. */
const runRemote = (env, script, options) =>
    runSsh([...sshOptions(), sshDestination(env), remoteCommand(script)], options);

/** Captures the output of a remote command instead of streaming it. */
const captureRemote = (env, script) => {
    const result = spawnSync("ssh", [...sshOptions(), sshDestination(env), remoteCommand(script)], {
        encoding: "utf8"
    });
    return { status: result.status, stdout: (result.stdout || "").trim() };
};

/** The Node version the target must run. `.node-version` is the one place it is set. */
const readNodeVersion = () => {
    const version = readFileSync(".node-version", "utf8").trim();
    if (!VERSION_PATTERN.test(version)) {
        console.error(`Error: .node-version must hold a bare X.Y.Z version, found "${version}".`);
        process.exit(1);
    }
    return version;
};

/** The version `node --version` reports on the target, or null when no usable node answers. */
const remoteNodeVersion = (env) => {
    const { status, stdout } = captureRemote(env, "node --version");
    const match = /^v(\d+\.\d+\.\d+)$/m.exec(stdout);
    return status === 0 && match ? match[1] : null;
};

/**
 * Installs `version` on the target when it runs anything else. The service keeps its
 * old binary until the restart later in the deploy.
 */
const ensureNodeVersion = (env, version) => {
    const current = remoteNodeVersion(env);
    if (current === version) {
        console.log(`  already on ${version}`);
        return;
    }
    console.log(`  ${current ?? "no working node"} -> ${version}`);
    // `version` passed VERSION_PATTERN in readNodeVersion, so it is safe inside the remote script.
    if (runRemote(env, `sudo -n ${INSTALL_NODE} ${version}`, { allowFailure: true }) !== 0) {
        console.error(`Error: could not install Node ${version} on the target.`);
        console.error(`If sudo refused, the target lacks ${INSTALL_NODE} or its sudoers rule.`);
        console.error("Both come from proxmox/scripts/provision-calendar-puzzle.sh in the network repository.");
        process.exit(1);
    }
    const installed = remoteNodeVersion(env);
    if (installed !== version) {
        console.error(`Error: the target reports Node ${installed ?? "<none>"} after the install, not ${version}.`);
        process.exit(1);
    }
};

/**
 * Removes every Node version on the target except the active one. The deploy calls it
 * only after the service is healthy, so a failed deploy leaves the old versions in place.
 * A failure here is a warning, not an error: the deploy itself has already succeeded.
 */
const pruneNodeVersions = (env) => {
    if (runRemote(env, `sudo -n ${INSTALL_NODE} --prune`, { allowFailure: true }) !== 0) {
        console.warn(`  Warning: could not remove the old Node versions on ${sshDestination(env)}.`);
        console.warn(`  The target may lack the sudoers rule for "${INSTALL_NODE} --prune", or an install-node without it.`);
        console.warn("  Both come from proxmox/scripts in the network repository.");
    }
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const waitForHealth = async (env) => {
    const url = `http://localhost:${SERVICE_PORT}/api/health`;
    const attempts = 30;
    for (let i = 1; i <= attempts; i++) {
        const { stdout } = captureRemote(env, `curl -sS -o /dev/null -w '%{http_code}' --max-time 5 ${url} || true`);
        if (stdout === "200") {
            console.log(`  healthy after ${i} attempt(s)`);
            return true;
        }
        process.stdout.write(`  attempt ${i}/${attempts}: ${stdout || "no response"}\r`);
        await sleep(1000);
    }
    console.error("");
    return false;
};

const main = async () => {
    let values;
    try {
        ({ values } = parseArgs({
            options: {
                env: { type: "string", short: "e" },
                "skip-tests": { type: "boolean", default: false }
            },
            strict: true
        }));
    }
    catch (err) {
        console.error(`Error: ${err.message}`);
        printUsageAndExit();
    }

    const env = values.env;
    if (!env || !ENVIRONMENTS.includes(env)) {
        printUsageAndExit();
    }

    // Checked before anything touches the network, so a version mismatch costs nothing.
    const nodeVersion = readNodeVersion();

    const target = sshDestination(env);
    console.log(`Deploying ${env} to ${target} (${proxmoxHost(env)})`);

    step(`Checking ${target} is reachable`);
    if (runSsh([...sshOptions(), target, "true"], { allowFailure: true }) !== 0) {
        console.error(`Error: cannot reach ${target}.`);
        console.error("Is the container running? A dev LXC is stopped unless in use.");
        process.exit(1);
    }

    if (values["skip-tests"]) {
        console.log("\n!!! Skipping the test gate. !!!");
    }
    else {
        step("Running the test gate");
        runNpm(["run", "test"]);
    }

    step("Building");
    runNpm(["run", "build"]);

    // After the build, so a broken build never changes the target's Node. Before
    // `npm ci`, so the dependencies install with the npm that ships with this version.
    step(`Ensuring Node ${nodeVersion} on ${target}`);
    ensureNodeVersion(env, nodeVersion);

    const stagingDir = mkdtempSync(join(tmpdir(), "calendar-puzzle-deploy-"));
    const archive = join(stagingDir, "payload.tar.gz");

    try {
        step("Packing the payload");
        console.log(`  ${PAYLOAD.join(", ")}`);
        run("tar", [...tarFlags(), "-czf", archive, ...PAYLOAD]);

        step(`Shipping to ${target}`);
        run("scp", [...sshOptions(), archive, `${target}:${REMOTE_ARCHIVE}`]);

        step("Unpacking on the target");
        runRemote(env, `tar -xzf ${REMOTE_ARCHIVE} -C ${APP_DIR} && rm -f ${REMOTE_ARCHIVE}`);

        step("Installing production dependencies");
        // --ignore-scripts is also set in the shipped .npmrc. Passing it documents intent.
        // npm needs a login shell: /opt/node/bin reaches PATH through /etc/profile.d, and
        // npm's own shebang is `#!/usr/bin/env node`.
        runRemote(env, `cd ${APP_DIR} && npm ci --omit=dev --ignore-scripts`);

        step(`Restarting ${SERVICE_NAME}`);
        runRemote(env, `sudo -n systemctl restart ${SERVICE_NAME}`);

        step("Waiting for health");
        if (!(await waitForHealth(env))) {
            console.error(`Error: ${SERVICE_NAME} did not become healthy.`);
            // This needs the deploy account to be in the systemd-journal group, which
            // provision-calendar-puzzle.sh grants. Without it journalctl prints nothing
            // and still exits 0, which reads as "no interesting logs" rather than "no
            // access" -- so if this comes back empty, check `id -nG` before believing it.
            console.error(`Read the log: ssh ${target} 'journalctl -u ${SERVICE_NAME} --no-pager -n 50'`);
            process.exit(1);
        }

        step(`Removing old Node versions from ${target}`);
        pruneNodeVersions(env);

        console.log(`\n✓ Deployed ${env} to ${target}`);
        console.log(`  Origin: http://${proxmoxHost(env)}:${SERVICE_PORT}`);
        // The origin answered the health check above, so testing it again from
        // inside the network proves nothing new. What is still untested is the
        // path the players take: DNS, TLS and the tunnel in front of this LXC.
        // Print the game, not the health endpoint, so one click opens it in a browser.
        console.log("  Test it end to end:");
        console.log(`    ${publicUrl(env)}`);
        if (env === "dev") {
            console.log("\n  Dev must pass before production. Then run: npm run deploy:production");
        }
    }
    finally {
        rmSync(stagingDir, { recursive: true, force: true });
    }
};

main().catch((err) => {
    if (err.isConfigError) {
        console.error(`\n${err.message}\n`);
    }
    else {
        console.error("Unexpected error:", err);
    }
    process.exit(1);
});
