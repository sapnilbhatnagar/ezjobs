import { IconButton } from "@mui/material";
import Tooltip from "./Tooltip";
import { Volume2, VolumeX } from "lucide-react";
import { useInteractionSound } from "../lib/useInteractionSound";
export default function SoundToggle() {
  const sound = useInteractionSound();
  return (
    <Tooltip
      title={
        sound.enabled ? "Mute interface sounds" : "Turn on interface sounds"
      }
    >
      <IconButton
        className="sound-toggle shared-sound-toggle"
        aria-label={
          sound.enabled ? "Mute interface sounds" : "Turn on interface sounds"
        }
        aria-pressed={sound.enabled}
        onClick={sound.toggle}
      >
        {sound.enabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
      </IconButton>
    </Tooltip>
  );
}
