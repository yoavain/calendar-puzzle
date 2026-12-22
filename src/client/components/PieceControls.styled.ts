import { alpha, styled } from "@mui/material/styles";
import Stack from "@mui/material/Stack";
import IconButton from "@mui/material/IconButton";

export const PieceControlsContainer = styled(Stack)(({ theme }) => ({
    position: "absolute",
    bottom: 10,
    left: "50%",
    transform: "translateX(-50%)",
    // A dark pill that lies on the felt. The same in both themes.
    backgroundColor: "rgba(20,14,10,0.6)",
    borderRadius: theme.game.radius.pill,
    padding: theme.spacing(0.5),
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)",
    zIndex: 10
}));

export const PieceControlButton = styled(IconButton)(({ theme }) => ({
    color: theme.game.wood.tileText,
    "&:hover": {
        backgroundColor: alpha(theme.game.wood.tileText, 0.16)
    },
    "&.Mui-disabled": {
        color: alpha(theme.game.wood.tileText, 0.35)
    }
}));
