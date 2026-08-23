import type { Preview } from "@storybook/react-vite";
import { Provider } from "../src/components/ui/provider";

const preview: Preview = {
  parameters: {
    controls: { matchers: { color: /(background|color)$/i, date: /Date$/i } },
  },
  // A toolbar switch rather than a story per mode: every story can be checked
  // in both, and `forcedTheme` pins it so next-themes does not read the OS.
  globalTypes: {
    colorMode: {
      description: "Colour mode",
      toolbar: {
        title: "Colour mode",
        icon: "mirror",
        items: [
          { value: "light", title: "Light" },
          { value: "dark", title: "Dark" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { colorMode: "light" },
  // The same provider the app mounts, so a component looks in isolation exactly
  // as it does in place — same tokens, same colour mode.
  decorators: [
    (Story, context) => (
      <Provider forcedTheme={context.globals.colorMode as string}>
        <Story />
      </Provider>
    ),
  ],
};

export default preview;
