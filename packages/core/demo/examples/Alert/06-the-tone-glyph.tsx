import { Stack, Text, ToneGlyph } from "../../../src";

export const title = "The tone glyph";
export const lead = "`ToneGlyph` is the icon the tones use: a message of your own can say its tone by shape as well as by colour; `size` is in pixels.";

export default function TheToneGlyph() {
  return (
    <Stack gap={2}>
      <Stack direction="row" gap={2} align="center">
        <ToneGlyph tone="success" size={16} />
        <Text>Import finished</Text>
      </Stack>
      <Stack direction="row" gap={2} align="center">
        <ToneGlyph tone="warning" size={16} />
        <Text>3 rows were skipped</Text>
      </Stack>
      <Stack direction="row" gap={2} align="center">
        <ToneGlyph tone="danger" size={20} />
        <Text>The export failed</Text>
      </Stack>
    </Stack>
  );
}
