import { styled } from "@mui/material/styles";
import ButtonBase from "@mui/material/ButtonBase";
import Popover from "@mui/material/Popover";

const TOUCH_TARGET_PX = 44;

export const MarkerButton = styled(ButtonBase)(({ theme }) => ({
    position: "relative",
    flexShrink: 0,
    borderRadius: theme.game.radius.md,
    // The row of the switch is lower than a touch target, so the target reaches past the row and changes no size
    "@media (pointer: coarse)": {
        "&::after": {
            content: "\"\"",
            position: "absolute",
            left: -8,
            right: -8,
            top: "50%",
            height: TOUCH_TARGET_PX,
            transform: "translateY(-50%)"
        }
    }
}));

/** A small paper card in a walnut frame, like the dialogs. */
export const LegendPopover = styled(Popover)(({ theme }) => ({
    "& .MuiPopover-paper": {
        width: 280,
        marginTop: theme.spacing(1),
        padding: theme.spacing(1.5, 2),
        backgroundColor: theme.game.table.dialogPaper,
        backgroundImage: "none",
        border: `3px solid ${theme.game.wood.plateEdge}`,
        borderRadius: theme.game.radius.md
    }
}));

export const LegendList = styled("ul")(({ theme }) => ({
    listStyle: "none",
    margin: theme.spacing(0.75, 0),
    padding: 0
}));

export const LegendRow = styled("li")(({ theme }) => ({
    display: "flex",
    alignItems: "center",
    gap: theme.spacing(1.5),
    margin: theme.spacing(0, -0.75),
    padding: theme.spacing(0.5, 0.75),
    borderRadius: theme.game.radius.sm,
    fontSize: theme.game.fontSize.sm,
    fontVariantNumeric: "tabular-nums",
    "&[aria-current]": {
        backgroundColor: theme.palette.action.selected,
        fontWeight: 600
    }
}));
