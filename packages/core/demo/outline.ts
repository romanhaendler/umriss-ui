/* The outline of the demo - in one place.

   It is data, not markup: the sidebar, the jump palette, the
   page head, the props tables and the screenshot suite all read from it. Two
   lists that mean the same thing drift apart.

   On naming. A page is called what a developer searches the component by - by
   its name and not by a category. Composite parts stand with their parent:
   `CardHeader` with `Card`, `SplitButton` with `ButtonGroup`. Whoever looks
   for `CardHeader` finds it where it is used anyway.

   On the address. It is single-segment: `#/button`. The rubric is
   deliberately NOT in it. A rubric sorts the sidebar and means nothing inside
   the library; were it in the address, every re-sorting of the sidebar would
   break every link (CONTEXT.md, "Rubric"). Component names are unique across
   the library, so one segment is enough.

   What is NOT here: the examples. They come from the files under
   `demo/examples/` and from nothing else - a list beside them would be exactly
   the second truth this head argues against.

   On the cut. The rubrics of the sidebar tree:
   Getting started, Customising, Layout, Typography, Actions, Forms, Choosing,
   Dates and times, Feedback, Overlays, Navigation and Data display, after the
   Scenarios page that opens the demo. Within a rubric the pages run from the
   simple to the composed and not alphabetically: an alphabet is an index, and
   the palette is already one (CONTEXT.md, "Rubric"). One exception, by the
   same entry: `FormField` stands right after `Input`, because every later
   page of Forms, Choosing and Dates and times labels its control with it.

   The order follows the page, not taste: a sidebar sorted differently from
   what it jumps to confuses precisely when one trusts it. */

import { addresses, apiIndexRubric } from "@umriss-ui/demo/outline";
import type { Rubric } from "@umriss-ui/demo/outline";

export type { Rubric, Page } from "@umriss-ui/demo/outline";

export const OUTLINE: readonly Rubric[] = [
  {
    id: "getting-started",
    name: "Getting started",
    sentence: "What an application sets up once, before the first component.",
    pages: [
      {
        id: "installation",
        name: "Installation",
        sentence: "What an application does once before its first component: install the package, choose the fonts and let light and dark follow the page. The styles load themselves, and no provider is needed.",
        about: [
          "The command installs the package alone: React 19 or newer is its only peer and stays the application's own. Importing a component brings its stylesheet along; `@umriss-ui/core/styles.css` stays exported for setups that link stylesheets by hand. The styles touch nothing outside the components: no rule on `html`, `body` or `*` (ADR-0021).",
          "Colours, sizes, fonts and light and dark are tokens, `--u-…` custom properties you override with ordinary CSS: [Theming](#/theming) lists them. The fonts are the application's: the tokens name Geist first and fall back to the system fonts, and nothing is loaded. For Geist, install `@fontsource/geist-sans` (400, 500, 600) and `@fontsource/geist-mono` (400).",
          "**Touch.** Under a finger (a coarse primary pointer) hit areas are at least 24 × 24 px, a field's text is 16 px and behaviours follow the gesture; a `md` control stays 32 px and a `sm` one 26 px. To grow them to 44 px, the height WCAG 2.5.5 names, import `@umriss-ui/core/touch-scale.css` once, anywhere in the entry file: before or after core's own styles makes no difference. Every `md` and `sm` control grows with it - buttons, fields, selects, Tabs, and the table's toolbar, pagination and row actions and the alarms' Acknowledge and Shelve buttons. What does not grow: `xs`, menu rows, calendar days, checkboxes, switches and radios; they keep their size and their 24 × 24 px hit areas (ADR-0079).",
        ],
        limits: [
          "No font is loaded or bundled.",
          "Chrome 125, Firefox 121 and Safari 17.5 or newer; an older browser discards the tokens and shows the components unstyled.",
        ],
        keysOf: ["button"],
        types: [],
        exports: [],
        installs: true,
      },
      {
        id: "umrissprovider",
        name: "UmrissProvider",
        sentence: "Sets once, at the root, what an application shares: the density of its tables, where overlays open, how long toasts stay and where they stand, and the language. It is optional; every component works the same without it.",
        about: [
          "It holds these four settings and nothing else: no theme (see [Installation](#/installation)) and no defaults for a component's own props. It writes nothing onto the document.",
          "Keep the objects you pass outside the component or memoised: a new object on every render is a new setting on every render.",
        ],
        alternatives: [
          { when: "Only the wording or the formats of one section differ", use: "language" },
        ],
        keysOf: ["button", "menu", "datepicker"],
        accessibility: [
          "Where a `ToastProvider` stands inside it, the toasts' two live regions stand where the overlays go: in the `portalTarget` before the first message, so that it is heard there, and inside the topmost modal dialog while one is open. [Toast](#/toast) describes them.",
        ],
        limits: ["No theme and no default variants for components: a component is configured by its own props."],
        types: ["UmrissProviderProps", "ToastConfig"],
        exports: ["UmrissProvider"],
      },
    ],
  },
  {
    id: "customising",
    name: "Customising",
    sentence: "What every component shares and an application sets once: its colours, its size, its words.",
    pages: [
      {
        id: "theming",
        name: "Theming",
        sentence: "Make the components look like your product (theme, colours, dark mode, CSS variables). Every colour, size, shadow and duration they draw with is a token, a `--u-…` custom property, and the tokens are the whole styling API: override one with ordinary CSS, for the application or for one region. The table lists each with its light and dark value.",
        about: [
          "The library writes its CSS in three cascade layers, `umriss.tokens`, `umriss.base` and `umriss.components`. CSS outside any layer wins over every layered rule, whatever its specificity and whatever order the stylesheets load in, so one unlayered `:root { --u-color-accent: … }` in your stylesheet is the whole override: no `!important`, no import order (ADR-0021). Inside a layer of your own it wins only if that layer was named after the library's; the Styles section of core's README gives the declaration for Tailwind v4 and for a wrapper library.",
          "Every token with two values is written `light-dark(<light>, <dark>)` and resolves against the `color-scheme` the element inherits. The library sets `color-scheme` nowhere: your `html.dark { color-scheme: dark }`, or your theme library's, switches the components, nothing set means light, and an element with its own `color-scheme` is a region in the other mode. An override written `light-dark(…)` follows the mode; a single colour holds in both.",
          "**A lowered build keeps a JavaScript dark mode light.** A mode set in CSS works in every build. Where a build lowers `light-dark()` (Vite 8 and Next 16 by default), a mode set only from JavaScript or through a variable - next-themes, MUI, Mantine, an inline `style` - stays light. Then write one rule such as `[data-theme=\"dark\"] { color-scheme: dark; }`, or raise the CSS target to the browser floor: Vite `build: { cssTarget: [\"chrome125\", \"firefox121\", \"safari17.5\"] }`, Next a `browserslist` in `package.json` (`\"chrome >= 125\", \"firefox >= 121\", \"safari >= 17.5\"`). In development core warns once when it sees this.",
          "**Print.** Under `@media print` the components print for a reader, and nothing is set: overlays, toasts and the skip link are left off the sheet; cards and overlays keep a hard grey edge instead of a shadow; a dark application prints in the light theme (every surface that carries the library's text context takes `color-scheme: light`); and a verdict keeps its word or glyph beside its colour. Text you set yourself outside the components keeps your own colours. The paper size and the page breaks of your own layout are your `@page` and `break-*` rules.",
          "Style through tokens only. The tokens in the table are the styling API and change only with an entry in the changelog; the `data-*` attributes and class names in the components' markup are internal and may change in any version (ADR-0045). Where no token reaches what you want to change, ask for one: a selector on the markup breaks without warning.",
        ],
        accessibility: [
          "A theme changes colours and sizes, never the roles: an [Alert](#/alert) of tone warning or danger still announces itself, and every pair of text and ground the tokens set holds the contrast of WCAG 2.1 AA in light and in dark.",
        ],
        keysOf: ["button", "checkbox", "switch", "typography"],
        limits: [
          "No theme object, no theme provider and no theme switch: a theme is a set of token overrides in your stylesheet, the mode is the page's `color-scheme` (ADR-0021).",
          "A token that names another resolves where it is declared: set `--u-color-accent` on a region, and `--u-focus-ring`, which names it on `:root`, still draws the application's accent there. Set the naming token in the region too.",
          "A panel opened in a portal - a popover, a tooltip, a toast - takes the tokens and the `color-scheme` of the place it lands, not of the region it was opened from; inside a dialog the toasts take the tokens of the dialog's place. Give [UmrissProvider](#/umrissprovider) a `portalTarget` inside the region, or override on `:root` - as for the toasts' distance from the window's edge and its sides, `--u-toast-inset-top`, `--u-toast-inset-bottom`, `--u-toast-inset-start` and `--u-toast-inset-end`.",
        ],
        types: [],
        exports: [],
      },
      {
        id: "sizes",
        name: "Sizes",
        sentence: "How wide and how tall a field is (width, height, field size). A field fills its place, holds still in a row whatever it shows, takes the width of its value with `chars`, and takes one size from the place it stands in.",
        about: [
          "Width. Say nothing, and a field fills the place that gives it a width - a form's column, a grid's cell, a dialog. Where the place asks the field instead - a row, a toolbar, a column that lines up at the start - the field is its natural width: 16 characters of its own type for a text field, select and combobox, 20 for a multiselect (two chips and the counter), 10 for a number, 40 for a textarea, the longest value of its formats for a date picker. What it shows never moves it: not its value, not its options, not its chips (ADR-0041).",
          "`chars` gives the width in characters - the room for the value, with the field's padding, glyph, cross and steppers added. Given, the field is that wide in every place. Either way it is never wider than its place, and what does not fit ends in an ellipsis.",
          "Height. Every control with two heights takes `size`, `sm` or `md`. `ControlSizeProvider` sets it for a place - a toolbar, a dense form; a control's own `size` wins, and a popover, dialog or tooltip opened from inside starts without it.",
        ],
        alternatives: [
          { when: "A width the layout decides - two columns, a field beside a button", use: "stack-and-grid" },
          { when: "A whole table's density, rows and controls together", use: "umrissprovider" },
        ],
        limits: [
          "No width in pixels: a width in characters scales with the type, under a finger too; a place's width is the layout's.",
          "`Slider` and `FileInput` take no `chars` - they show no text to count; their width is the place's, or their natural width where the place asks.",
          "A field does not grow to fill a row: give it room with the row's own layout (`flex: 1` on its FormField, or a grid).",
          "A place that sizes itself by its content and has no width to stop at - an `auto` grid track, an inline block, a row that does not wrap - gives a field at least its natural width, as it gives a native input its own; on a narrow screen let such a row wrap, or size the track with `minmax(0, auto)`.",
        ],
        keysOf: [
          "button",
          "buttongroup",
          "input",
          "textarea",
          "numberinput",
          "switch",
          "select",
          "multiselect",
          "datepicker",
          "daterangepicker",
          "datetimerangepicker",
          "modal",
        ],
        types: ["ControlSizeProviderProps"],
        exports: ["ControlSizeProvider"],
      },
      {
        id: "language",
        name: "Language",
        sentence: "The words and the number and date notation the components write themselves: English by default, German in one import, and any single entry your own. Wording is a directory of named entries, not a translation call (also called i18n or localisation).",
        about: [
          "English needs nothing (ADR-0018). German ships as the subpath `@umriss-ui/core/wording/de` with `GERMAN_WORDING` and `GERMAN_FORMATS`, the two halves of a language; take both in one import (ADR-0019, ADR-0024).",
          "Pass them to the `language` of [UmrissProvider](#/umrissprovider) for the application, or to `LanguageProvider` for one section. Both merge entry by entry: what you leave out keeps its default. Every wording is typed `Wording`, so a whole language of your own misses no entry without a compile error.",
        ],
        alternatives: [
          { when: "The application also sets a density, a portal target or toasts", use: "umrissprovider" },
        ],
        limits: [
          "Two languages ship; a third is a `Wording` object of your own. No right-to-left (ADR-0032).",
          "It holds only what the components say themselves; your labels, titles and data are yours to translate.",
        ],
        keysOf: ["button", "numberinput", "combobox", "datepicker"],
        types: ["LanguageOptions"],
        exports: ["LanguageProvider", "useWording", "useFormats"],
      },
    ],
  },
  {
    id: "layout",
    name: "Layout",
    sentence: "How a screen's parts are arranged, grouped and given room.",
    pages: [
      {
        id: "stack-and-grid",
        name: "Stack and Grid",
        sentence: "Lay a screen's parts out in a column, a row or a grid, spaced by the library's spacing steps instead of pixel numbers (flex and grid layout). Reach for them before a wrapper with margins of its own.",
        about: [
          "A gap is a step of the 4 px scale from 1 to 8, the same steps every component spaces itself by, so a screen keeps its proportions. `align` and `justify` pass `alignItems` and `justifyContent` through unchanged; for the rest of flexbox and grid, set `style`.",
        ],
        limits: ["No breakpoints and no responsive props: a grid follows the width through `minItemWidth`, anything else is your stylesheet's.", "Tiles are not arranged by the user: for a dashboard the reader arranges, see `@umriss-ui/dashboard` (ADR-0064)."],
        keysOf: ["button"],
        types: ["StackProps", "GridProps"],
        exports: ["Stack", "Grid"],
      },
      {
        id: "divider",
        name: "Divider",
        sentence: "A line between two groups of content, across or upright, that may name the part after it (also called a separator or rule).",
        alternatives: [{ when: "A group that needs a surface and a heading of its own", use: "card" }],
        keysOf: ["button"],
        types: ["DividerProps"],
        exports: ["Divider"],
      },
      {
        id: "card",
        name: "Card",
        sentence: "A surface that holds one block of a screen together: a head with its title and actions, and a body (also called a panel or tile). Reach for it for each block of a dashboard or a detail view.",
        about: [
          "The line under the head is not the normal case; whitespace carries the hierarchy. Set it where the body runs edge to edge, a table or a log, together with a flush body.",
          "A collapsible card turns its head into the button for its body, with the state in the card or, controlled, in your application.",
        ],
        alternatives: [
          { when: "Many sections of one long content, opened one or several at a time", use: "accordion" },
          { when: "A line between two groups without a surface", use: "divider" },
        ],
        keys: [
          { key: "Tab", action: "Reaches the actions in the head and, in a collapsible card, its Show or Hide button; a folded body is inert and passed over." },
          { key: "Enter / Space", action: "On Show or Hide, unfolds or folds the body." },
        ],
        keysOf: ["button"],
        types: ["CardProps", "CardHeaderProps", "CardBodyProps"],
        exports: ["Card", "CardHeader", "CardBody"],
      },
      {
        id: "splitter",
        name: "Splitter",
        sentence: "Two panes with a draggable line between them (also called a split view or resizable panes). Use it when the user needs both at once and decides how much of each: a list beside its detail, a chart above its alerts.",
        about: [
          "A splitter divides the room it is given and does not size it: give its box a height. For three panes, nest a splitter in one of the two.",
          "Name the separator after the pane it sizes, so a screen reader says \"Services, 35\" instead of the general name.",
        ],
        alternatives: [{ when: "Views the user switches between rather than sees together", use: "tabs" }],
        keys: [
          { key: "Arrow Left / Arrow Right", action: "Side by side: moves the line by one step, 5 % unless set otherwise." },
          { key: "Arrow Up / Arrow Down", action: "One above the other: moves the line by one step." },
          { key: "Home / End", action: "Moves the line to the smallest or the largest share." },
          { key: "Enter", action: "Folds the first pane to its smallest share; again, brings it back." },
        ],
        limits: [
          "Two panes per splitter, no more. Tiles are not arranged by the user: for a dashboard the reader arranges, see `@umriss-ui/dashboard` (ADR-0064).",
          "It does not remember the share beyond its own life; keep it in the user's settings through `value` and `onChange`.",
        ],
        types: ["SplitterProps"],
        exports: ["Splitter"],
      },
    ],
  },
  {
    id: "typography",
    name: "Typography",
    sentence: "The type a screen is set in.",
    pages: [
      {
        id: "typography",
        name: "Typography",
        sentence: "Sets paragraphs, headings and links on the library's type scale, so a screen of your own reads like the components around it. Reach for it wherever you would otherwise style text by hand.",
        about: [
          "A heading's outline level and its size are independent: choose the level for the page's structure, the size for the eye.",
          "`Text` renders a `p`; inside a line, render it `as` a `span`.",
        ],
        alternatives: [
          { when: "Text only a screen reader should hear", use: "visuallyhidden" },
          { when: "A figure read against its limits, with unit and verdict", use: "stat" },
          { when: "A short status word in colour", use: "badge" },
        ],
        keys: [
          { key: "Tab", action: "Reaches each `Link`; `Text` and `Heading` are not stops." },
          { key: "Enter", action: "Follows the link; an `external` one opens in a new tab." },
        ],
        limits: [
          "No truncation and no line length: both depend on the column, which only the application knows.",
          "No prose styles for lists, quotes or rich text (ADR-0032).",
          "`Link` renders a plain `a` and knows no router; pass it the address your router resolves.",
        ],
        types: ["TextProps", "HeadingProps", "LinkProps"],
        exports: ["Text", "Heading", "Link"],
      },
      {
        id: "visuallyhidden",
        name: "VisuallyHidden",
        sentence: "Text a screen reader announces but the eye does not see (also called screen-reader-only or sr-only). Reach for it when a visible label is clear from its surroundings but not on its own, and for a skip link.",
        alternatives: [
          { when: "A hint every user should be able to see", use: "tooltip" },
          { when: "A button that shows only an icon", use: "iconbutton" },
        ],
        keys: [{ key: "Tab", action: "Reaches a `focusable` one and shows it while it has focus." }],
        limits: ["It hides from the eye only; to hide something from everyone, do not render it."],
        types: ["VisuallyHiddenProps"],
        exports: ["VisuallyHidden", "announce"],
      },
    ],
  },
  {
    id: "actions",
    name: "Actions",
    sentence: "What a user presses when something is to happen.",
    pages: [
      {
        id: "button",
        name: "Button",
        sentence: "Starts one action when pressed: save, send, deploy, delete. Its variant says how much weight the action carries beside its neighbours, and while the action runs it shows that it is busy and cannot be pressed twice.",
        about: [
          "Use the primary variant once per surface, and danger only for what cannot be undone. `ghost` is quiet in the accent, `plain` quiet and neutral.",
          "A loading button locks itself and tells assistive technology it is busy; it needs no `disabled` beside it. A button is `type=\"button\"` unless you set another type, so it never sends a form by accident.",
        ],
        alternatives: [
          { when: "A button that shows only an icon", use: "iconbutton" },
          { when: "Several buttons that act on the same thing", use: "buttongroup" },
          { when: "One main action with rarer variants", use: "buttongroup" },
          { when: "Going to another page rather than doing something", use: "typography" },
          { when: "A setting that is on or off", use: "switch" },
        ],
        keys: [
          { key: "Tab", action: "Reaches the button; a `disabled` or `loading` one is not a stop." },
          { key: "Enter / Space", action: "Presses it." },
        ],
        accessibility: [
          "A native `button`, named by its label. While `loading` it is disabled and `aria-busy`, and the spinner inside it is a `status` named \"Loading\"; the label stays, so the name does not change.",
          "Under forced colours every variant keeps an outline where its edge would lie, and the primary one's is twice as wide, so it still stands out among its neighbours. With reduced motion a pressed button does not give way; only its colour changes.",
        ],
        limits: [
          "The label stays on one line; keep it short rather than let it wrap.",
          "No icon slot: an icon goes among the children, before the label, and the button sets its size.",
        ],
        types: ["ButtonProps"],
        exports: ["Button"],
      },
      {
        id: "iconbutton",
        name: "IconButton",
        sentence: "A square button that shows only an icon (also called an icon-only button): refresh, export, close, the actions of a row. Reach for it where the icon is known well enough to stand alone; its name is required and shows as a tooltip.",
        about: [
          "Its `aria-label` is required, and it is the accessible name and the tooltip in one: a screen reader hears it once, and the eye reads it on hover or keyboard focus.",
          "The icon is yours: an SVG, a glyph of the set, or an icon font's element. The button sets its size – 14 px, 12 px at `sm` – the size an SVG takes beside a label in a `Button` as well.",
          "It is a `Button` underneath, with the same sizes, loading state and variants; the default is `plain`, quiet and neutral. As the trigger of a `Menu` it anchors the panel, and its tooltip gives way while the menu is open.",
        ],
        alternatives: [
          { when: "The action is clearer said than drawn", use: "button" },
          { when: "Icon buttons that act on the same thing", use: "buttongroup" },
        ],
        keys: [
          { key: "Tab", action: "Reaches the button and shows its name." },
          { key: "Enter / Space", action: "Presses it." },
          { key: "Escape", action: "Hides the name." },
        ],
        limits: [
          "The tooltip always shows the name; a hint that says more than the name is a `Tooltip` around a `Button`.",
          "A touch screen shows no tooltip: choose icons whose meaning is common, or a `Button` with a label.",
        ],
        types: ["IconButtonProps"],
        exports: ["IconButton"],
      },
      {
        id: "buttongroup",
        name: "ButtonGroup",
        sentence: "Joins buttons that act on the same thing into one control. Its companion SplitButton runs one main action and keeps the rarer variants in a menu beside it (also called a dropdown or menu button).",
        about: [
          "Name every group with an `aria-label`; a screen reader otherwise announces only \"group\". Each button in it stays its own Tab stop.",
          "A group holds no selection: it does not remember which button was pressed.",
        ],
        alternatives: [
          { when: "One option out of a few that stays chosen", use: "radiogroup" },
          { when: "Several views of one place", use: "tabs" },
          { when: "Many actions and none of them the main one", use: "menu" },
        ],
        keys: [
          { key: "Tab", action: "Moves to the next button; on a split button, from the main action to the menu trigger." },
          { key: "Enter / Space", action: "Presses the focused button; on the trigger, opens the menu and focuses its first entry." },
          { key: "↓ / ↑", action: "Moves through the open menu's entries." },
          { key: "Home / End", action: "Jumps to the first or last entry." },
          { key: "Escape", action: "Closes the menu and returns focus to the trigger." },
        ],
        limits: ["No toggle or segmented state; a choice that stays is a radio group."],
        types: ["ButtonGroupProps", "SplitButtonProps"],
        exports: ["ButtonGroup", "SplitButton"],
      },
    ],
  },
  {
    id: "forms",
    name: "Forms",
    sentence: "Where a user types a value or sets one directly on the screen.",
    pages: [
      {
        id: "input",
        name: "Input",
        sentence: "A single line of text (text field, text box): names, references, addresses, search terms. Reach for it whenever the answer is short free text; for numbers take a [NumberInput](#/numberinput).",
        about: [
          "Put it in a [FormField](#/formfield): the field brings the label, the hint, the error and the wiring a screen reader needs. Every attribute of the native input passes through.",
          "It fills its place, or takes the width of its value with `chars` - a postcode `chars={5}`; in a row it is sixteen characters wide whatever it holds. How wide and how tall every field is stands on [Sizes](#/sizes).",
        ],
        alternatives: [
          { when: "A figure that is calculated with, with a unit and a range", use: "numberinput" },
          { when: "Text over several lines", use: "textarea" },
          { when: "One value out of a known list, found by typing", use: "combobox" },
        ],
        keys: [
          { key: "Tab", action: "Moves into the field and on. The cross of a `clearable` field is not a stop: the keyboard clears the field by its own editing keys." },
          { key: "Typing, arrows, Home / End", action: "The browser's own editing keys; the field adds none." },
        ],
        limits: [
          "No input masks or formatting while typing; check the value on leave or on submit.",
          "No validation of its own: the error is the application's, handed to the `FormField`.",
        ],
        types: ["InputProps"],
        exports: ["Input"],
      },
      {
        id: "formfield",
        name: "FormField",
        sentence: "The frame around a field: its label, a hint below it and the error that replaces the hint (validation messages). Wrap every field in one, so the question, the help and the problem are read out together.",
        about: [
          "Every field of Forms, Choosing and Dates and times reads its id, description, invalid and required state from the surrounding `FormField`; an `error` marks the field invalid by itself. A control of your own gets the same through `useFormField`. A panel that opens from a field and holds fields of its own (a search box, option checkboxes) stands inside a `FormFieldBoundary`, so they do not take the outer field's id.",
          "`required` sets the mark and `aria-required`; it checks nothing. When and how a value is checked stays with the application.",
          "A FormField keeps no space around itself: the fields of a form stand in a [Stack](#/stack-and-grid) or another container with a gap, which spaces them, so an error never touches the next label.",
          "Give a field a `name` and a `<form>` (or a React 19 `<form action>`) receives its value in `FormData`: the Combobox the value, not the label; the MultiSelect one entry per value; ColorPicker the lowercase `#rrggbb`; DatePicker `YYYY-MM-DD`; DateTimePicker ISO with the offset; a range picker `<name>Start` and `<name>End` (`startName`, `endName` rename them); NumberInput the plain number; empty `\"\"`. `formValue` writes a value another way.",
        ],
        keysOf: ["input", "numberinput", "checkbox", "select", "datepicker", "button"],
        limits: [
          "No validation: the caller's form library decides; pass `error` (ADR-0060). No form state and no submit handling either.",
          "One field per `FormField`; a group of fields that share one label is a fieldset of your own.",
        ],
        types: ["FormFieldProps", "FormFieldBoundaryProps"],
        exports: ["FormField", "useFormField", "FormFieldBoundary"],
      },
      {
        id: "textarea",
        name: "Textarea",
        sentence: "Text over several lines (multi-line text field): a comment, a summary, a note to the driver. It can grow with its text and count the characters left.",
        alternatives: [{ when: "A short answer on one line", use: "input" }],
        keys: [
          { key: "Tab", action: "Moves into the field and on; it is never typed into the text." },
          { key: "Enter", action: "Starts a new line; it does not send the form." },
          { key: "Typing, arrows, Home / End", action: "The browser's own editing keys; the field adds none." },
        ],
        accessibility: [
          "A native `textarea`. Inside a [FormField](#/formfield) it takes the field's label, hint, required and invalid state; without one, give it an `aria-label`.",
          "With `showCount` the characters left stand in a polite live region: a screen reader reads the count when it is free, not after every letter typed.",
        ],
        limits:["Plain text only: no formatting, mentions or rich text."],
        types: ["TextareaProps"],
        exports: ["Textarea"],
      },
      {
        id: "numberinput",
        name: "NumberInput",
        sentence: "A number typed exactly (numeric field, spin box): an amount, a weight, hours. It shows the unit inside the field, keeps the value in its range and steps with the arrow keys.",
        about: [
          "The value is a number or `null`. An empty field is `null`, not zero: a figure nobody gave is not a figure of zero.",
          "It writes and reads the number in the notation of the formats, so German users get a decimal comma through `@umriss-ui/core/wording/de` (ADR-0024). Every value reported is already clamped to the range; the text in the field follows when it is left.",
        ],
        alternatives: [
          { when: "A value set roughly, where the position between two bounds matters more than the exact figure", use: "slider" },
          { when: "A code or reference that is never calculated with", use: "input" },
        ],
        keys: [
          { key: "Arrow Up / Arrow Down", action: "Steps the value up or down by one step." },
          { key: "Shift + Arrow Up / Down", action: "Steps by ten steps." },
        ],
        limits: ["No expressions: “12*4” is not calculated.", "No currency conversion; the unit is a label."],
        types: ["NumberInputProps"],
        exports: ["NumberInput"],
      },
      {
        id: "slider",
        name: "Slider",
        sentence: "A value set roughly between two bounds (range slider): a share of traffic, an alert threshold, weekly hours. The position on the track says as much as the figure.",
        about: [
          "`onValueChange` reports a number already on the step and inside the bounds, by pointer and by key alike. Pair it with a [NumberInput](#/numberinput) on the same state when the exact figure matters too.",
        ],
        alternatives: [
          { when: "An exact figure, or a range without sensible bounds", use: "numberinput" },
          { when: "A lower and an upper end", use: "rangeslider" },
        ],
        keys: [
          { key: "Arrow Right / Arrow Up", action: "Increases the value by one step." },
          { key: "Arrow Left / Arrow Down", action: "Decreases the value by one step." },
          { key: "Page Up / Page Down", action: "Moves by a tenth of the range." },
          { key: "Home / End", action: "Moves to the lower or upper bound." },
        ],
        limits: ["One thumb: a range with two ends is the RangeSlider.", "Marks show values; they do not catch the thumb."],
        types: ["SliderProps"],
        exports: ["Slider"],
      },
      {
        id: "rangeslider",
        name: "RangeSlider",
        sentence: "A lower and an upper end set roughly on one track (range slider): an acceptable band, a price window, shift hours. The stretch between the two ends is filled.",
        about: [
          "`onValueChange` reports the pair `[from, to]`, already on the step grid from `min` and inside the bounds; the ends never cross, whether moved by pointer or key. A press on the bare track moves the nearer thumb.",
          "Each thumb is a slider of its own, named `Lower value` and `Upper value`. With a `name` the form gets `<name>Start` and `<name>End`, as the range pickers post, and a form's reset puts both back.",
        ],
        alternatives: [
          { when: "One value", use: "slider" },
          { when: "Exact figures at both ends", use: "numberinput" },
        ],
        keys: [
          { key: "Arrow Right / Arrow Up", action: "Increases the focused end by one step, up to the other end." },
          { key: "Arrow Left / Arrow Down", action: "Decreases the focused end by one step." },
          { key: "Page Up / Page Down", action: "Moves the focused end by a tenth of the range." },
          { key: "Home / End", action: "Moves the focused end to the lower or upper bound, or to the other end." },
        ],
        limits: ["No marks on the track; use the Slider's where marks are needed.", "The ends may meet; no minimum gap between them is kept."],
        types: ["RangeSliderProps"],
        exports: ["RangeSlider"],
      },
      {
        id: "checkbox",
        name: "Checkbox",
        sentence: "A yes or no that counts when the form is saved (tick box). It also shows the mixed state of a parent whose children are partly checked.",
        about: [
          "The mixed state is derived, never stored: set it when some children are checked, and a click on the parent checks all or none.",
        ],
        alternatives: [
          { when: "A setting that takes effect the moment it flips", use: "switch" },
          { when: "One choice out of a few that exclude each other", use: "radiogroup" },
        ],
        keys: [{ key: "Space", action: "Checks or unchecks the focused box." }],
        types: ["CheckboxProps"],
        exports: ["Checkbox"],
      },
      {
        id: "switch",
        name: "Switch",
        sentence: "On or off, taking effect at once (toggle): paging at night, autoscaling, a feature for one service. A screen reader announces it as a switch, on or off.",
        alternatives: [{ when: "A choice that only counts after a Save button", use: "checkbox" }],
        keys: [{ key: "Space", action: "Turns the focused switch on or off." }],
        limits: ["No pending or loading state; while your application applies the change, disable the switch or say so beside it."],
        types: ["SwitchProps"],
        exports: ["Switch"],
      },
      {
        id: "radiogroup",
        name: "RadioGroup",
        sentence: "One choice out of a few that all stay in view (radio buttons, option group). Each option may carry a sentence that explains it.",
        about: ["The group is one tab stop; the arrow keys move and choose at once, skipping disabled options, which stay visible."],
        alternatives: [
          { when: "Two to four short options without explanations, standing among fields", use: "segmentedcontrol" },
          { when: "More than about five options, or options that need no explanation", use: "select" },
          { when: "A single yes or no", use: "checkbox" },
          { when: "Several options at once", use: "multiselect" },
        ],
        keys: [
          { key: "Tab", action: "Moves into the group, onto the chosen option, and out again." },
          { key: "Arrow Down / Arrow Right", action: "Chooses the next option, wrapping at the end." },
          { key: "Arrow Up / Arrow Left", action: "Chooses the previous option." },
        ],
        types: ["RadioGroupProps", "RadioOption"],
        exports: ["RadioGroup"],
      },
      {
        id: "segmentedcontrol",
        name: "SegmentedControl",
        sentence: "One choice out of a few short possibilities, drawn as one control with a segment for each (segmented button, button toggle): a sunken track, the choice lifted out of it. As tall as a select, so it stands in a row of fields too.",
        about: [
          "A screen reader hears a radio group, each segment a radio with its position and whether it is chosen; the control is one tab stop, and the arrow keys move and choose at once, skipping disabled possibilities.",
          "Each segment is as wide as its word, and the width never follows the choice. `fill` takes the width of the place instead and shares it equally; an option's `icon` stands before its word.",
          "Two drawings: `inset`, the default - a sunken track with the choice lifted out of it; and `field` - a field's edge, the choice filled with ink, for a row whose fields it should match box for box. Both are a control's height with their words on a select's line, and the keys are the same.",
        ],
        alternatives: [
          { when: "Possibilities that need a line of explanation each", use: "radiogroup" },
          { when: "More than about four possibilities, or long ones", use: "select" },
          { when: "A single yes or no", use: "switch" },
        ],
        keys: [
          { key: "Tab", action: "Moves into the control, onto the chosen segment, and out again." },
          { key: "Arrow Right / Arrow Down", action: "Chooses the next segment, wrapping at the end." },
          { key: "Arrow Left / Arrow Up", action: "Chooses the previous segment." },
        ],
        limits: [
          "Two to four short possibilities: a word that does not fit its place ends in an ellipsis.",
          "No icons and no line of explanation in a segment; several chosen at once is not this control.",
        ],
        types: ["SegmentedControlProps", "SegmentedOption"],
        exports: ["SegmentedControl"],
      },
      {
        id: "fileinput",
        name: "FileInput",
        sentence: "Choose files from the system's dialog or drop them on the zone (file picker, upload field). The chosen files are listed with their size and can be removed one by one.",
        about: [
          "`accept` holds for the dialog and for a drop alike; a dropped file it refuses is named below the list instead of vanishing.",
          "It only chooses. Reading, checking and uploading the files are the application's.",
        ],
        keys: [{ key: "Space or Enter", action: "Opens the system's file dialog." }],
        limits: ["No upload, no progress and no size limit of its own; those belong to the application sending the files."],
        types: ["FileInputProps"],
        exports: ["FileInput"],
      },
    ],
  },
  {
    id: "choosing",
    name: "Choosing",
    sentence: "Where a user chooses one value or several from a list that opens.",
    pages: [
      {
        id: "select",
        name: "Select",
        sentence: "One choice from a short, known list (dropdown). Under a mouse and the keys it opens the Combobox's list; under a finger the system's picker, a wheel on the phone.",
        about: [
          "The field is a native `<select>`: it holds the value and the form, and `onChange` fires as it always did. Write the choices as `<option>` and `<optgroup>`; the list is drawn from them.",
          "An option with the empty value is the placeholder: muted in the field, and never marked as the choice in the list.",
        ],
        alternatives: [
          { when: "A long list that is searched by typing", use: "combobox" },
          { when: "Several values at once", use: "multiselect" },
          { when: "A few options that should all stay in view or need a sentence each", use: "radiogroup" },
        ],
        keys: [
          { key: "Arrow Down / Arrow Up, Space, Alt + Arrow, F4", action: "Opens the list on the chosen option. Enter in a closed field is passed on, to a form or a grid." },
          { key: "Arrow Up / Arrow Down, Home / End, Page Up / Page Down", action: "Moves in the open list." },
          { key: "Typing a letter", action: "Jumps to the next option starting with it; in a closed field it changes the choice." },
          { key: "Enter or Space", action: "Chooses the option the list stands on." },
          { key: "Escape or Tab", action: "Closes the list." },
        ],
        limits: ["The list shows the options' text: no icons, descriptions or search inside it - the Combobox searches."],
        types: ["SelectProps"],
        exports: ["Select"],
      },
      {
        id: "combobox",
        name: "Combobox",
        sentence: "One choice from a long list, found by typing (autocomplete, typeahead, searchable select): a driver, a service, an account. The list filters along while the value stays exactly one.",
        about: [
          "What is typed is a search term, not a value: the value changes only when a row is chosen or the field is cleared, and it is one option or `null`.",
          "The list keeps its given order while it filters; sort the options before you pass them if you want an order.",
        ],
        alternatives: [
          { when: "A short list that needs no search, with the system's picker under a finger", use: "select" },
          { when: "Several values at once", use: "multiselect" },
        ],
        keys: [
          { key: "Arrow Down / Arrow Up", action: "Opens the list, then moves through the rows." },
          { key: "Home / End", action: "In a list of more than 500 options, moves to the first or last row; in a shorter one they move the caret." },
          { key: "Enter", action: "Chooses the active row; with `creatable`, on text that fits no option, takes the text." },
          { key: "Escape", action: "Closes the list." },
        ],
        limits: ["Only an option can be chosen, unless `creatable` takes typed text as the value (string values only).", "No request of its own: `onSearch` reports the typed text and you fetch, debounce and cancel; `filter={false}` shows what you return."],
        types: ["ComboboxProps", "ComboboxOption"],
        exports: ["Combobox"],
      },
      {
        id: "multiselect",
        name: "MultiSelect",
        sentence: "Several values from a list (multi-select, tag picker): a project team, services to filter by. The chosen ones stand as chips in the field, with a view in the panel that shows only them.",
        about: [
          "The field stays one line tall: as many chips as fit, the rest as a “+N” button that opens the panel on the chosen values.",
          "Choosing never moves it: it fills its place, or in a row stands at twenty characters, or at its `chars`, and the chips follow its width ([Sizes](#/sizes)).",
          "The panel has a search, select all, select none and invert for what the search found, and it never reorders the list.",
        ],
        alternatives: [
          { when: "Exactly one value", use: "combobox" },
          { when: "A few options that should all stay in view", use: "checkbox" },
        ],
        keys: [
          { key: "Arrow Left / Arrow Right", action: "Moves across the chips and the “+N” button in the field." },
          { key: "Backspace", action: "On the field, removes the last chosen value; on a chip, removes that chip (so does Delete)." },
          { key: "Arrow Down / Arrow Up", action: "In the panel, moves between the search and the rows." },
          { key: "Enter", action: "In the search, ticks or unticks the first row found." },
          { key: "Space", action: "Ticks or unticks the focused row." },
          { key: "Escape", action: "Closes the panel." },
        ],
        types: ["MultiSelectProps", "MultiSelectOption"],
        exports: ["MultiSelect"],
      },
      {
        id: "colorpicker",
        name: "ColorPicker",
        sentence: "One colour, chosen on a square and a hue strip, typed as hex or as red, green and blue, or picked from the screen, from the application's own swatches (colour field): the line of a series, a tag, a state. The panel reads the colour against light and dark surfaces and compares it with the colour it opened with.",
        about: [
          "The value is a lowercase `#rrggbb` string or `null`; a given value in any hex spelling (`#ABC`, `2563EB`) is read, and anything else warns in development and reads as `null`. It reports on every settled step, so what the colour is for can follow at once.",
          "Escape and Cancel put the opening colour back, with one more `onValueChange`; Done, a click outside, a Tab out and a scroll keep the colour. The focus returns to the field in every case.",
        ],
        alternatives: [
          { when: "One of a few named options", use: "radiogroup" },
          { when: "A day or a moment", use: "datepicker" },
        ],
        keys: [
          { key: "Enter, Space or Arrow Down", action: "On the field, opens the panel." },
          { key: "Escape", action: "Puts back the colour the panel opened with and closes it." },
        ],
        limits: ["Hex only: no alpha, no `rgb()`, `hsl()` or `oklch()`."],
        types: ["ColorPickerProps", "ColorSwatch"],
        exports: ["ColorPicker"],
      },
    ],
  },
  {
    id: "dates-and-times",
    name: "Dates and times",
    sentence: "Where a user picks a day, a moment or a span of them from a calendar that opens.",
    pages: [
      {
        id: "datepicker",
        name: "DatePicker",
        sentence: "One day, picked in a calendar (date field): a delivery date, a due date. Weeks begin on Monday.",
        about: [
          "The calendar leaf on the pickers' triggers is `CalendarGlyph`; with `range` it carries the bar of the range pickers. The value contract of the four pickers stands here. `DatePicker` hands out a `Date` at local midnight on every path and reports as soon as the day is chosen. [DateTimePicker](#/datetimepicker) hands out an instant and reports only on Apply, Now or Clear. [DateRangePicker](#/daterangepicker) gives both ends at local midnight, both inclusive. [DateTimeRangePicker](#/datetimerangepicker) sets an all-day end to the end of the day, not to its midnight.",
          "`null` means no date, never 1 January 1970. A range never comes out backwards: ends picked in reverse are swapped, so there is no error state to handle. A time that falls into a clock change is named in the panel, never guessed: a skipped hour moves forward, and a doubled hour asks which of the two.",
        ],
        alternatives: [
          { when: "A day and a time of day", use: "datetimepicker" },
          { when: "A span of days", use: "daterangepicker" },
          { when: "A span with times at both ends", use: "datetimerangepicker" },
        ],
        keys: [
          { key: "Enter or Space", action: "On the field, opens the calendar; on a day, chooses it." },
          { key: "Arrow keys", action: "Move a day left or right, a week up or down." },
          { key: "Escape", action: "Closes the calendar and returns to the field." },
        ],
        limits: ["The field itself takes no typing; a date is typed in the open panel, below the calendar.", "Dates and times are the reader's unless the formats name a time zone (ADR-0076)."],
        types: ["DatePickerProps", "CalendarGlyphProps"],
        exports: ["DatePicker", "CalendarGlyph"],
      },
      {
        id: "datetimepicker",
        name: "DateTimePicker",
        sentence: "One moment, day and time of day in one field (date-time field): when an incident began, when an alert fired.",
        about: [
          "It reports only on Apply, Now or Clear, never with a day that has no time yet. The value contract of the pickers stands on [DatePicker](#/datepicker).",
          "Around a clock change the panel names a skipped hour and asks which of a doubled hour is meant, for example 02:30 on 25 October 2026.",
        ],
        alternatives: [
          { when: "A day without a time", use: "datepicker" },
          { when: "A time of day without a day", use: "timeinput" },
          { when: "A span with times at both ends", use: "datetimerangepicker" },
        ],
        keys: [
          { key: "Arrow keys", action: "In the calendar, move a day or a week." },
          { key: "Enter or Space", action: "On a day, chooses it and moves on to the hour." },
          { key: "Arrow Up / Arrow Down", action: "In a time field, steps the hour, minute or second." },
          { key: "Enter", action: "In a time field, applies the value." },
          { key: "Escape", action: "Closes the panel without a change." },
        ],
        limits: ["Dates and times are the reader's unless the formats name a time zone (ADR-0076)."],
        types: ["DateTimePickerProps"],
        exports: ["DateTimePicker"],
      },
      {
        id: "timeinput",
        name: "TimeInput",
        sentence: "A time of day without a day (time field): when a shift starts, when a job runs, a daily cut-off. The hour, minute and second fields of the date-time picker, standing alone.",
        about: [
          "The value is the text `HH:mm`, or `HH:mm:ss` with `withSeconds`, as a native time input has it - on a 24-hour clock, and the same text a form posts. `null` is empty; the first field set on an empty time brings the others to zero.",
          "The fields type themselves onwards, and a pasted `14:30` is split between them. `onBlur` runs when focus leaves all of them, not between two.",
        ],
        alternatives: [
          { when: "A day and a time of day", use: "datetimepicker" },
          { when: "A length of time rather than a time of day", use: "numberinput" },
        ],
        keys: [
          { key: "0 - 9", action: "Types the two digits of a field and moves on to the next." },
          { key: "Arrow Up / Arrow Down", action: "Steps the field by one, round the clock." },
        ],
        limits: ["No 12-hour clock and no time zone: a time of day is the text it is written as."],
        types: ["TimeInputProps"],
        exports: ["TimeInput"],
      },
      {
        id: "daterangepicker",
        name: "DateRangePicker",
        sentence: "A span of days, from one day to another (date range): leave, a sprint, a reporting period. Two months side by side, presets for the usual spans, and the days counted while the pointer moves.",
        about: [
          "Both ends lie at local midnight and both count. The value contract of the pickers stands on [DatePicker](#/datepicker).",
          "The same `{ from, to }` shape is what `@umriss-ui/table` reads a date filter from.",
        ],
        alternatives: [
          { when: "A span with times at both ends", use: "datetimerangepicker" },
          { when: "A single day", use: "datepicker" },
        ],
        keys: [
          { key: "Arrow keys", action: "Move a day or a week, across both months." },
          { key: "Enter or Space", action: "Sets the start, then the end." },
          { key: "Escape", action: "Closes the panel." },
        ],
        limits: ["One span; no list of separate days."],
        types: ["DateRangePickerProps"],
        exports: ["DateRangePicker"],
      },
      {
        id: "datetimerangepicker",
        name: "DateTimeRangePicker",
        sentence: "A span with a time at each end (date-time range): a planned downtime, a release freeze, the minutes an objective was breached. The footer shows the duration while it is set.",
        about: [
          "It starts on All day: two clicks set the days, from 00:00 to the end of the last day. Untick All day to type the times. It reports only on Apply. The value contract of the pickers stands on [DatePicker](#/datepicker).",
          "A clock change is named for each end separately.",
        ],
        alternatives: [
          { when: "Whole days only", use: "daterangepicker" },
          { when: "A single moment", use: "datetimepicker" },
        ],
        keys: [
          { key: "Arrow keys", action: "In the calendar, move a day or a week." },
          { key: "Enter or Space", action: "Sets the start day, then the end day." },
          { key: "Arrow Up / Arrow Down", action: "In a time field, steps its value." },
          { key: "Enter", action: "In a time field, applies the span." },
          { key: "Escape", action: "Closes the panel without a change." },
        ],
        limits: ["Dates and times are the reader's unless the formats name a time zone (ADR-0076).", "No recurring windows."],
        types: ["DateTimeRangePickerProps"],
        exports: ["DateTimeRangePicker"],
      },
    ],
  },
  {
    id: "feedback",
    name: "Feedback",
    sentence: "What tells a user how things stand and that something is under way.",
    pages: [
      {
        id: "spinner",
        name: "Spinner",
        sentence: "A turning circle that says something is running, without saying how far (also called a loading indicator). Reach for it for short waits whose length nobody knows, beside a word that says what runs.",
        about: [
          "It takes the colour of the text around it and announces itself as “Loading”; name it better with `aria-label` where the word beside it is not enough.",
        ],
        alternatives: [
          { when: "You know how far the job has come", use: "progressbar" },
          { when: "You know the shape of the content that is coming", use: "skeleton" },
          { when: "A button waiting for the action it started", use: "`loading` on [Button](#/button)" },
        ],
        keysOf: ["button"],
        accessibility: [
          "An `svg` with the role `status`, named \"Loading\" by the wording or by your `aria-label`; the role stays whatever you pass. It draws no text, so its name is all a screen reader hears of it. Where a word beside it already says what runs, as in a loading toast, hide it with `aria-hidden`.",
          "With reduced motion it turns at less than half its speed instead of stopping, so it still says that something runs.",
        ],
        limits: ["One shape and no figure: for how far a job has come, use a [ProgressBar](#/progressbar)."],
        types: ["SpinnerProps"],
        exports: ["Spinner"],
      },
      {
        id: "progressbar",
        name: "ProgressBar",
        sentence: "A bar that shows how far a job has come, or that it runs while nobody knows how far (also called a progress indicator). Reach for it for imports, uploads and anything else that counts towards an end.",
        about: [
          "`value` runs from 0 to 1; values outside are clamped. A screen reader hears the percentage, or `valueText` where a count says it better.",
          "It has no tone: progress is neither good nor bad, and a job at 90 % is not a warning.",
        ],
        alternatives: [
          { when: "A measured share read against a bound: utilisation, budget used", use: "meter" },
          { when: "A short wait with nothing to count", use: "spinner" },
        ],
        keysOf: ["button"],
        accessibility: [
          "The role `progressbar`, named by `label` - \"Progress\" if you give none - or by your `aria-labelledby`. With a `value` it carries the whole percentage as `aria-valuenow`, and `valueText` as `aria-valuetext`; without one it carries no value, the state a screen reader knows as indeterminate.",
          "It is no live region: a screen reader reads the value when it reaches the bar, and a job that finishes announces nothing. Say the end in words, in an [Alert](#/alert) or a [Toast](#/toast).",
          "Under forced colours the track takes an edge and the fill the system's selection colour. With reduced motion the sweep of a bar without a value runs three times slower.",
        ],
        limits: ["No colour of verdict and no steps of its own; for a job in steps, stack one bar per step."],
        types: ["ProgressBarProps"],
        exports: ["ProgressBar"],
      },
      {
        id: "skeleton",
        name: "Skeleton",
        sentence: "Grey shapes that stand where content is still loading and hold the height it will have (also called a placeholder or shimmer). Reach for it when you know the layout of what is coming, so nothing jumps when it arrives.",
        about: [
          "A skeleton is hidden from screen readers. Mark the region that is loading with `aria-busy`, and say in words what loads where that matters.",
        ],
        alternatives: [
          { when: "The layout of what is coming is unknown", use: "spinner" },
          { when: "You can say how far the loading has come", use: "progressbar" },
        ],
        keysOf: ["button"],
        accessibility: [
          "Every skeleton is `aria-hidden`: a screen reader meets nothing where it stands, and nothing is announced when the content replaces it. The region that loads carries `aria-busy` from you, and a word where the wait matters.",
          "With reduced motion the shimmer stops, and the shape stands in a still, faint grey.",
        ],
        limits: ["It draws a shape and nothing else; the rows, cards and layout it stands in for are yours."],
        types: ["SkeletonProps"],
        exports: ["Skeleton"],
      },
      {
        id: "alert",
        name: "Alert",
        sentence: "A message that stays in the page until its matter is settled (also called a banner or callout). Reach for it when the reader must notice something here: a failed import, an approval waiting, a form that did not save.",
        about: [
          "`warning` and `danger` interrupt a screen reader at once; `neutral`, `accent` and `success` are read out politely when the reader is free. Choose the tone by what the reader has to do, not by the colour you want.",
          "Dismissing is reported through `onDismiss` and nothing more: whether and when the message comes back is your state.",
          "The icon beside the text is `ToneGlyph`, which a message of your own can use to say its tone by shape as well as by colour.",
        ],
        alternatives: [
          { when: "Confirming something that has already happened, which may pass unnoticed", use: "toast" },
          { when: "A question the user must answer before an action goes ahead", use: "confirmdialog" },
          { when: "A list or panel with nothing in it", use: "emptystate" },
        ],
        keys: [
          { key: "Tab", action: "Reaches the actions, then the dismiss cross." },
          { key: "Enter / Space", action: "On the cross, calls `onDismiss`; the alert goes when you remove it." },
        ],
        keysOf: ["button"],
        accessibility: [
          "The role follows the tone: `warning` and `danger` are an `alert`, which interrupts a screen reader; `neutral`, `accent` and `success` are a polite `status`, read when the reader is free.",
          "The title is a paragraph, not a heading, so an alert does not enter the page's outline. The dismiss cross is named \"Close message\", or by `dismissLabel`.",
        ],
        limits: [
          "No timer: an alert stays until you remove it. A message that goes by itself is a toast.",
          "No stack or queue of messages; place each alert where its matter is.",
        ],
        types: ["AlertProps", "ToneGlyphProps"],
        exports: ["Alert", "ToneGlyph"],
      },
      {
        id: "toast",
        name: "Toast",
        sentence: "Short feedback in the corner of the window that interrupts nothing and goes away by itself (also called a snackbar or notification). Reach for it to confirm what has just happened: saved, exported, approved.",
        about: [
          "`useToast` needs a `ToastProvider` around the application, once, at the root.",
          "Toasts stand above an open modal dialog and can be used there: they are seen, pressed and heard, and stay where they were while a dialog opens or closes.",
          "`held` on the `ToastProvider` holds them back while a surface they must not cover is open: none is seen or heard, their time stands still, and they come back with the time they had left, so nothing is lost.",
          "A toast stays five seconds by default. Its clock stops while the deck is open – under the pointer, with the focus inside it – and runs on with the time that was left.",
          "The title says what has happened, in about one line: “Invoice not sent”. Why, and what to do next, go in the description.",
          "Nothing that must be read goes in a toast: whoever looked elsewhere has missed it. `duration: 0` keeps one until it is closed – for the rare message whose loss costs something, since a corner full of standing toasts stops being read.",
          "Several toasts stand as a deck: the newest in front, a count on it, two edges behind it. It opens under the pointer, on the count, with the focus inside it, or with Alt+T; Escape gives the focus back.",
          "At most three that leave by themselves stand at once (`toast.limit` in the [UmrissProvider](#/umrissprovider)); the oldest of them gives way to a new one, as if closed. A toast with `duration: 0` and a `loading` toast never give way and do not count.",
        ],
        alternatives: [
          { when: "The reader must see it, or it stays true until something is done", use: "alert" },
          { when: "The reader must decide before going on", use: "confirmdialog" },
        ],
        keys: [
          { key: "Alt + T", action: "While a toast stands and is not held back, moves the focus into the messages and opens the deck." },
          { key: "Tab / Shift + Tab", action: "Moves through the toasts' actions and close crosses; a keyboard focus inside opens the deck and holds every toast's clock." },
          { key: "Enter / Space", action: "On an action, runs it and closes its toast; on a cross, closes the toast." },
          { key: "Escape", action: "Closes the deck; after Alt + T, the focus goes back to where it was." },
        ],
        keysOf: ["button"],
        accessibility: [
          "Two live regions stand in the corner before the first message, since a region that arrives with its text is often not read: a neutral, success or loading toast goes into a polite `status`, a warning or danger one into an `alert` that interrupts, the table [Alert](#/alert) follows too. While a toast stands, the corner is a region named \"Messages (Alt+T)\".",
          "The count on a deck of several is out of the tab order, since a focus on it would open the deck and take the count away; the keyboard opens the deck by Alt + T or by moving into it. A loading toast has no cross and does not leave by itself: `update` turns it into its outcome.",
          "With reduced motion toasts appear, stack and leave without movement.",
          "Inside a modal dialog the live regions move with the toasts, so a message is heard there as well as outside.",
        ],
        limits: [
          "One action at most, and never the only way to what it offers: the toast leaves by itself. What needs a decision needs an [Alert](#/alert) or a [ConfirmDialog](#/confirmdialog).",
          "One position for the whole application, set in the [UmrissProvider](#/umrissprovider); none per toast.",
          "One `ToastProvider` per application, at its root. A second one in the same document draws a second deck at the same place and the two lie on each other; in development it is reported on the console.",
          "No queue: a toast over the limit pushes the oldest timed one out rather than waiting. Lasting and `loading` toasts are not capped: the deck holds every one of them beside the timed ones.",
          "Without the Popover API the deck moves with a dialog that transforms itself: inside a dialog the toasts stand in the top layer only where the browser has it, and elsewhere they are a fixed box in the dialog.",
        ],
        types: ["ToastOptions", "ToastAction"],
        exports: ["ToastProvider", "useToast"],
      },
      {
        id: "emptystate",
        name: "EmptyState",
        sentence: "What stands where a list or panel has nothing to show: what is missing, why, and the way forward (also called a blank slate). Reach for it for a first use, a filter that found nothing, or a queue that is clear.",
        alternatives: [
          { when: "Something went wrong and the reader must act", use: "alert" },
          { when: "The content is still loading", use: "skeleton" },
        ],
        keysOf: ["button", "tag"],
        types: ["EmptyStateProps"],
        exports: ["EmptyState"],
      },
    ],
  },
  {
    id: "overlays",
    name: "Overlays",
    sentence: "What opens above the screen and closes again.",
    pages: [
      {
        id: "tooltip",
        name: "Tooltip",
        sentence: "A sentence of explanation that appears while the pointer rests on an element or the keyboard focus is on it (also called a hint). Reach for it to explain an abbreviation or a control; an icon button names itself as an [IconButton](#/iconbutton).",
        about: [
          "It wraps exactly one element that can take focus and a ref; on text, give a `span` a `tabIndex` of 0.",
          "Anything that stands only in a tooltip is lost on a touch screen. Keep it to a sentence that repeats or explains what is already there.",
          "It shows for keyboard focus, not for the focus a click leaves behind, and a tooltip that repeats its element's `aria-label` does not describe the element a second time.",
        ],
        alternatives: [
          { when: "The content has a link, a button or more than a sentence", use: "popover" },
          { when: "The reader must see it without hovering", use: "Plain text beside the element" },
        ],
        keys: [
          { key: "Tab", action: "Focusing the element shows its tooltip; moving focus away hides it." },
          { key: "Escape", action: "Hides the tooltip." },
        ],
        limits: [
          "No interactive content and no rich layout inside: it is read, never used.",
          "No placement option: it stands above its element and flips below where there is no room.",
        ],
        types: ["TooltipProps"],
        exports: ["Tooltip"],
      },
      {
        id: "popover",
        name: "Popover",
        sentence: "A surface that hangs from a trigger and closes on Escape, an outside click or scrolling (also called a popup, flyout or dropdown panel). Reach for it for a small panel of your own: a filter, a detail, a short form.",
        about: [
          "It is controlled: you hold `open`, and `onOpenChange` reports each wish to close. Only you know whether it may close now, for instance with a half-filled form in it.",
          "It places itself below its anchor, flips above where there is no room and stays inside the window. Inside a dialog it portals into that dialog, so it never lands behind it.",
          "`Menu`, `Tooltip`, `Select`, `Combobox`, `MultiSelect` and the pickers stand on it, so they all place and dismiss the same way.",
        ],
        alternatives: [
          { when: "A list of actions", use: "menu" },
          { when: "A sentence of explanation", use: "tooltip" },
          { when: "The user must answer before going on", use: "modal" },
        ],
        keys: [
          { key: "Escape", action: "Asks to close; with `restoreFocus` the focus returns to the trigger." },
        ],
        limits: [
          "No padding and no inner layout: it brings the overlay's surface - ground, corners, shadow - and the rest is yours. A `className` restates the surface where one needs another.",
          "It does not trap focus; a surface the user must answer is a [Modal](#/modal).",
        ],
        types: ["PopoverProps"],
        exports: ["Popover"],
      },
      {
        id: "menu",
        name: "Menu",
        sentence: "A list of actions that opens under a button (also called a dropdown menu). Reach for it when a place has more actions than room for buttons, or for the actions of each row in a list.",
        about: [
          "The entries are things that happen, not values that stay; choosing one runs it and closes the menu so the result is in view.",
          "An [IconButton](#/iconbutton) makes the trigger for a row; its label says what it acts on, such as “Actions for INC-1048”.",
        ],
        alternatives: [
          { when: "The user chooses a value that stays", use: "select" },
          { when: "The actions belong to a point or a row that is right-clicked", use: "contextmenu" },
          { when: "Two or three actions that fit as buttons", use: "buttongroup" },
          { when: "Many commands across the application, found by typing", use: "commandpalette" },
        ],
        keys: [
          { key: "Enter or Space", action: "On the trigger, opens the menu and moves focus to the first entry; on an entry, runs it and closes the menu." },
          { key: "↓ / ↑", action: "Moves to the next or previous entry, wrapping at the ends; disabled entries are skipped." },
          { key: "Home / End", action: "Moves to the first or last entry." },
          { key: "Escape", action: "Closes the menu and returns focus to the trigger." },
          { key: "Tab", action: "Closes the menu and moves on from the trigger." },
        ],
        limits: [
          "No submenus and no checkable entries.",
        ],
        types: ["MenuProps", "MenuItemProps"],
        exports: ["Menu", "MenuItem", "MenuSeparator"],
      },
      {
        id: "contextmenu",
        name: "ContextMenu",
        sentence: "A menu that opens at a point, for a right-click on something that is not a button: a row, a canvas, a bar in a schedule (also called a right-click menu). The entries and the keyboard are those of the menu.",
        about: [
          "It is controlled: spread `useContextMenuTrigger` on the target and keep the point it hands you - a right-click, the menu key and a long press with a finger (the only way on iOS) all give one - and open it there. `onOpenChange` reports the wish to close. Focus goes to the first entry and back to where it was on closing.",
          "A right-click and a long press are invisible to a keyboard; the hook also opens it on Shift+F10 or the menu key at the focused element. Keep the actions reachable some other way too.",
        ],
        alternatives: [
          { when: "The actions have a visible trigger", use: "menu" },
        ],
        keys: [
          { key: "↓ / ↑", action: "Moves to the next or previous entry, wrapping at the ends; disabled entries are skipped." },
          { key: "Home / End", action: "Moves to the first or last entry." },
          { key: "Escape", action: "Closes the menu and returns focus to where it was." },
          { key: "Enter or Space", action: "Runs the focused entry and closes the menu." },
          { key: "Shift+F10 or the menu key", action: "Opens the menu at the focused element, which `useContextMenuTrigger` listens for." },
        ],
        limits: [
          "It listens to no right-click itself: the element and the point are yours, through the hook.",
          "No submenus and no checkable entries, as in the menu.",
        ],
        types: ["ContextMenuProps", "ContextMenuTriggerProps"],
        exports: ["ContextMenu", "MenuItem", "MenuSeparator", "useContextMenuTrigger"],
      },
      {
        id: "modal",
        name: "Modal",
        sentence: "A window above the page that holds the focus until it is answered or closed (also called a dialog). Reach for it for a short task that interrupts the page: create an item, edit its settings, read a policy.",
        about: [
          "It is controlled: you hold `open`, and `onClose` reports Escape, the cross and a click on the backdrop. Whether it closes is yours, so a window with unsaved edits can ask first.",
          "The title in `ModalHeader` names the dialog for a screen reader. The height follows the content; where it does not fit, only `ModalBody` scrolls.",
          "A `<form>` around body and footer takes `style={{ display: \"contents\" }}`, so that the body still scrolls under a footer that stays; the fields in it stand in a [Stack](#/stack-and-grid), which spaces them.",
          "It is the browser's modal dialog: focus stays inside, the page behind cannot be scrolled, and focus returns to the opener on closing.",
          "Focus lands on the first control in the window other than the cross, else on the window itself. A field with `autoFocus` inside takes it instead.",
        ],
        alternatives: [
          { when: "A detail beside the list the user came from", use: "drawer" },
          { when: "One yes-or-no before something that cannot be undone", use: "confirmdialog" },
          { when: "A small panel that should not block the page", use: "popover" },
        ],
        keys: [
          { key: "Tab / Shift+Tab", action: "Moves between the controls inside; focus does not leave the window." },
          { key: "Escape", action: "Asks to close: `onClose` is called, and the window goes when you close it." },
        ],
        limits: [
          "No non-modal window and no dragging or resizing: a panel that leaves the page usable is layout – a [Splitter](#/splitter).",
        ],
        types: ["ModalProps", "ModalHeaderProps"],
        exports: ["Modal", "ModalHeader", "ModalBody", "ModalFooter"],
      },
      {
        id: "drawer",
        name: "Drawer",
        sentence: "A modal window that slides in from the left or right edge of the screen (also called a side sheet or side panel). Reach for it for the detail of something picked from a list, while the list stays in sight behind it.",
        about: [
          "Everything the modal promises holds: the focus stays inside, Escape and a click beside it ask to close, and the focus returns to the button that opened it. Header, body and footer are the modal's parts.",
          "Its width is the token `--u-drawer-width`: set it once for the application, or in one drawer's `style` where it needs more room.",
        ],
        alternatives: [
          { when: "A task that has nothing to do with what lies behind it", use: "modal" },
          { when: "A side panel that stays open while the page is used", use: "splitter" },
        ],
        keys: [
          { key: "Tab / Shift+Tab", action: "Moves between the controls inside; focus does not leave the window." },
          { key: "Escape", action: "Asks to close: `onClose` is called, and the window goes when you close it." },
        ],
        limits: [
          "Modal on purpose, with no non-modal mode: a panel beside a page the user keeps working in is layout, not an overlay.",
          "Only the left and right edges; nothing slides in from the top or bottom.",
        ],
        types: ["DrawerProps"],
        exports: ["Drawer", "ModalHeader", "ModalBody", "ModalFooter"],
      },
      {
        id: "confirmdialog",
        name: "ConfirmDialog",
        sentence: "A small modal window with one question and two buttons, for the moment before something that cannot be undone (also called a confirmation). Reach for it before deleting, rejecting or closing for good.",
        about: [
          "Use it only where the step cannot be taken back: a question before every action gets clicked away, and then it no longer protects the one that mattered.",
          "It does not close itself on `onConfirm`, so you can show `loading` while the request runs. Cancelling, by Escape, the cross or the second button, calls `onClose`.",
        ],
        alternatives: [
          { when: "The user fills in fields before confirming", use: "modal" },
          { when: "The action can be undone afterwards", use: "Do it, and confirm it with a [Toast](#/toast)" },
        ],
        keys: [
          { key: "Tab / Shift+Tab", action: "Moves between the controls inside; focus does not leave the window." },
          { key: "Escape", action: "Asks to close: `onClose` is called, and the window goes when you close it." },
          { key: "Enter or Space", action: "Presses the focused button." },
        ],
        limits: [
          "A title, a description and two buttons, nothing more: fields belong in a [Modal](#/modal).",
        ],
        types: ["ConfirmDialogProps"],
        exports: ["ConfirmDialog"],
      },
      {
        id: "commandpalette",
        name: "CommandPalette",
        sentence: "A search field above the page that finds commands and places as you type (also called a command menu or quick switcher). Reach for it when an application has more actions and pages than any menu can show.",
        about: [
          "It matches by subsequence, not by substring: “ack” finds “Acknowledge the alert”, and the matched letters are marked so an unexpected find explains itself. A candidate's group is searched too.",
          "A candidate is an id, a label and a group; what happens on choosing is yours, so pages and commands live in one list.",
          "Without `restingItems` the empty palette is only the field. The library keeps no memory: pass recent choices as `restingItems` and rank them with `weight`.",
        ],
        alternatives: [
          { when: "A value for a form field, chosen from a list", use: "combobox" },
          { when: "A few actions under one button", use: "menu" },
        ],
        keys: [
          { key: "Cmd+K / Ctrl+K", action: "Opens the palette, with `useCommandPaletteShortcut`." },
          { key: "/", action: "Opens the palette too, except while typing in a text field." },
          { key: "↓ / ↑", action: "Moves through the finds while the field keeps the focus." },
          { key: "Enter", action: "Chooses the marked find." },
          { key: "Escape", action: "Closes the palette." },
        ],
        limits: [
          "No memory of past choices and no ranking of its own beyond the match: recency and frequency are weights you keep.",
          "No nested steps or arguments: a command that needs input opens your own form after it is chosen.",
        ],
        types: ["CommandPaletteProps", "CommandPaletteItem"],
        exports: ["CommandPalette", "useCommandPaletteShortcut"],
      },
    ],
  },
  {
    id: "navigation",
    name: "Navigation",
    sentence: "How a user finds their way through a screen and between screens.",
    pages: [
      {
        id: "breadcrumb",
        name: "Breadcrumb",
        sentence: "Shows where the current page sits in a hierarchy and leads back up to any level above it (also called a trail or path). Where the trail runs out of room, its middle levels fold into a menu.",
        about: [
          "The last level is the current page: marked as such and not a link. Routing is yours: a level with an `href` alone is followed by the browser, one with `onSelect` runs your router instead.",
        ],
        alternatives: [
          { when: "The steps of a procedure, not places in a hierarchy", use: "stepper" },
          { when: "The whole hierarchy to browse, not the path to one place", use: "treeview" },
        ],
        keys: [
          { key: "Tab", action: "Moves through the levels, and to the button of the folded ones." },
          { key: "Enter", action: "Follows a level; on the button, opens the menu of folded levels." },
          { key: "Arrow Down / Arrow Up", action: "Walks the menu of folded levels." },
          { key: "Escape", action: "Closes the menu and returns the focus to its button." },
        ],
        limits: ["It neither routes nor reads the address: the trail is what you pass."],
        types: ["BreadcrumbProps", "BreadcrumbEntry"],
        exports: ["Breadcrumb"],
      },
      {
        id: "tabs",
        name: "Tabs",
        sentence: "Several views of one thing in one place, exactly one of them visible (also called a tab bar). Reach for tabs when the views are alternatives the user switches between, not content to compare side by side.",
        about: [
          "Only the visible panel stands in the document; a hidden panel keeps no focus, scroll position or live region.",
          "Uncontrolled, the tabs keep the choice themselves. Controlled, they remember nothing, so the visible tab can come from the address.",
        ],
        alternatives: [
          { when: "Sections a reader may open several of at once", use: "accordion" },
          { when: "Two views the user needs side by side", use: "splitter" },
        ],
        keys: [
          { key: "Tab", action: "Moves onto the visible tab, then on into its panel." },
          { key: "Arrow Right / Arrow Left", action: "Shows the next or previous tab, wrapping at the ends." },
          { key: "Home / End", action: "Shows the first or the last tab." },
        ],
        limits: ["More tabs than fit scroll sideways within the list; there is no overflow menu, and no closing or reordering of tabs."],
        types: ["TabsProps", "TabProps", "TabPanelProps"],
        exports: ["Tabs", "TabList", "Tab", "TabPanel"],
      },
      {
        id: "accordion",
        name: "Accordion",
        sentence: "Long content in sections behind headers the user opens one or several at a time (also called collapsible sections or a disclosure). Reach for it where a reader needs a few of many sections, such as settings, a runbook or a report.",
        about: [
          "Each header is a button inside a heading; set the heading level that fits the page's outline. A folded section keeps its content and its fields' values, hidden and inert.",
        ],
        alternatives: [
          { when: "Alternative views of which exactly one shows", use: "tabs" },
          { when: "One block that folds on its own", use: "card" },
        ],
        keys: [
          { key: "Arrow Down / Arrow Up", action: "Moves to the next or previous header, wrapping and passing disabled ones." },
          { key: "Home / End", action: "Moves to the first or the last header." },
          { key: "Enter or Space", action: "Opens or folds the section." },
          { key: "Tab", action: "Moves into an open section's content; its fields keep their own keys." },
        ],
        limits: ["A folded section's content stays rendered; for heavy content, render it only while its section is open."],
        types: ["AccordionProps", "AccordionItemProps"],
        exports: ["Accordion", "AccordionItem"],
      },
      {
        id: "stepper",
        name: "Stepper",
        sentence: "Shows how far a procedure has come: which steps are done, which one is being worked on, which lie ahead and which failed (also called a progress tracker). Reach for it for approvals, rollouts and closing routines.",
        about: [
          "Each state is said as a word as well as drawn, so a screen reader hears \"done\", \"current step\", \"upcoming\" or \"failed\". A failed step stays failed when the procedure moves past it; past the last step, every step is done.",
        ],
        alternatives: [
          { when: "Progress as a share of a known amount, without named steps", use: "progressbar" },
          { when: "Where a page sits in a hierarchy", use: "breadcrumb" },
        ],
        keysOf: ["button"],
        accessibility: [
          "An ordered list, so a screen reader says how many steps there are and which one it reads. The current step carries `aria-current=\"step\"`; every other step's state follows its label as a word only a screen reader hears, and the drawn number, tick or cross is hidden from it.",
          "It announces nothing when `current` moves on: a reader hears the new state where it reads the list. A step that must be heard as it fails is said in an [Alert](#/alert); a share of a step's work stands in a [ProgressBar](#/progressbar), as in the deployment.",
          "Under forced colours the lines between the steps take the system's text colour, and the current step's marker an outline in the selection colour.",
        ],
        limits: [
          "The steps are read, not navigated: no keys, no clicks, and no next or back of its own. Moving on is your application's decision, by a done step's label as a button or by buttons of its own.",
          "No branching or optional steps; pass the steps that apply.",
        ],
        types: ["StepperProps", "StepperStep"],
        exports: ["Stepper"],
      },
      {
        id: "treeview",
        name: "TreeView",
        sentence: "A hierarchy the user expands, walks with the keys and optionally ticks (also called a tree or outline). Reach for it for folders, teams and cost-centre structures; large trees stay quick because only the visible rows are drawn.",
        about: [
          "`useTree` takes your data and a reader that says how to get a key, a label and the children; the tree owns only the view state over your data.",
          "The active node, where the keys are, and the checked nodes are two states, never one. A tick cascades down, a partly ticked branch shows as mixed, and a disabled node stays visible and walkable but is never ticked (ADR-0003, ADR-0005).",
          "Loading is yours: an unloaded branch reports that it was opened and shows that it is loading, and cascades and searches leave it alone until your data brings its children.",
        ],
        alternatives: [
          { when: "Only the path to the current place", use: "breadcrumb" },
          { when: "Rows with columns, grouped under headings", use: "`Table` with grouping from @umriss-ui/table" },
        ],
        keys: [
          { key: "Arrow Down / Arrow Up", action: "Moves to the next or previous visible node." },
          { key: "Arrow Right", action: "Expands the node; on an expanded one, moves to its first child." },
          { key: "Arrow Left", action: "Collapses the node; on a collapsed one, moves to its parent." },
          { key: "Home / End", action: "Moves to the first or the last visible node." },
          { key: "Enter", action: "Activates the node." },
          { key: "Space", action: "With checks: ticks or unticks the node." },
          { key: "Shift + Space", action: "With checks: ticks from the last ticked node to this one." },
          { key: "Shift + Arrow Down / Up", action: "With checks: moves and ticks in one gesture." },
          { key: "Ctrl + A", action: "With checks: ticks everything, or nothing if everything is ticked." },
          { key: "A letter", action: "Moves to the next node whose label starts with what was typed." },
        ],
        limits: [
          "No dragging nodes to rearrange them.",
          "It fetches nothing and handles no loading errors: retries and messages stay in your application (ADR-0005).",
        ],
        types: ["TreeViewProps", "TreeSearchProps"],
        exports: ["TreeView", "TreeSearch", "useTree"],
      },
      {
        id: "benchmark",
        name: "Benchmark",
        sentence: "A large virtualised tree, measured in this browser rather than claimed: the first render, a walk down it with the arrow keys and a scroll.",
        about: ["The figures in `packages/core/docs/capabilities-tree.md` come from here. The page adds nothing to the tree; it times it from outside."],
        keysOf: ["treeview"],
        types: [],
        exports: ["useVirtual"],
      },
    ],
  },
  {
    id: "data-display",
    name: "Data display",
    sentence: "Single values and labels, read at a glance.",
    pages: [
      {
        id: "avatar",
        name: "Avatar",
        sentence: "A round mark for a person or a team: a picture, or initials taken from the name. Reach for it at the head of a lane or beside a name in a table cell.",
        about: [
          "The name is required: it names the mark for a screen reader, and the initials are derived from it - the first letters of the first and the last word. `initials` overrides them, for a team.",
          "A picture that fails to load gives way to the initials.",
        ],
        alternatives: [
          { when: "A status or a count at the edge of something", use: "badge" },
        ],
        limits: [
          "No stack of avatars and no presence dot.",
        ],
        types: ["AvatarProps"],
        exports: ["Avatar"],
      },
      {
        id: "badge",
        name: "Badge",
        sentence: "A small word or number at the edge of something else: a status, a count (also called a label or chip). Reach for it to mark the state of a row, or how many items wait behind a button.",
        about: [
          "It is never the only place a state is said: the word inside carries the meaning, and the tone repeats it for the eye.",
        ],
        alternatives: [
          { when: "The user can remove it, or it stands for a chosen filter", use: "tag" },
          { when: "A figure read against limits", use: "stat" },
        ],
        keysOf: ["button"],
        limits: [
          "It cannot be clicked or removed; a label the user acts on is a [Tag](#/tag).",
          "It counts nothing itself: capping at “99+” is yours.",
        ],
        types: ["BadgeProps"],
        exports: ["Badge"],
      },
      {
        id: "tag",
        name: "Tag",
        sentence: "A short label on content that the user can remove where you allow it (also called a chip). Reach for it for active filters, chosen values and assignments.",
        about: [
          "`onRemove` turns the label into a control. In a `TagGroup` the whole group is one tab stop, and focus moves to the neighbour after a removal instead of falling to the top of the page.",
          "A `disabled` tag keeps its place and loses its remove button: disabled speaks about the button, not the label. Every tone keeps its contrast in both themes, and the word carries the meaning.",
        ],
        alternatives: [
          { when: "A status that cannot be acted on", use: "badge" },
          { when: "The user picks several values from a list", use: "multiselect" },
        ],
        keys: [
          { key: "Tab", action: "Enters the group on one tag and leaves it on the next Tab." },
          { key: "← / → or ↑ / ↓", action: "Moves to the previous or next tag in the group." },
          { key: "Home / End", action: "Moves to the first or last tag." },
          { key: "Delete or Backspace", action: "Removes the focused tag and moves focus to its neighbour." },
        ],
        limits: [
          "No field for typing new tags: a tag input is a [MultiSelect](#/multiselect).",
          "Tags are not toggles: a set of choices to switch on and off is a group of [Checkbox](#/checkbox) or a [ButtonGroup](#/buttongroup).",
        ],
        types: ["TagProps", "TagGroupProps"],
        exports: ["Tag", "TagGroup"],
      },
      {
        id: "stat",
        name: "Stat",
        sentence: "A single figure with its verdict: read against limits, with the history before it, the deviation from its target and how fresh it is (also called a KPI tile or metric card). Reach for it for the few numbers a screen is watched for.",
        about: [
          "The tile gets a rule, not a colour: `limits` are values with a side and a severity, and the colour and the verdict word follow from them. The same limit model drives the charts' limit lines (ADR-0006).",
          "Four verdicts, in order: in order, unknown, warning, alarm. A missing or non-finite value is unknown, never in order. A `target` is missed by an amount and shown as a signed deviation; it is never a limit.",
          "Freshness is a separate axis: with `asOf` and `ages` the tile says when its value is stale or lost and keeps its verdict, since the last value is the best one there is (ADR-0010). `useFreshness` gives the same reading for your own parts.",
        ],
        alternatives: [
          { when: "A share of a whole, drawn as a bar", use: "meter" },
          { when: "Only the shape of a history, in a row or a cell", use: "sparkline" },
          { when: "A value over time with axes and limit lines", use: "`Line` and `LimitLine` from @umriss-ui/charts" },
        ],
        accessibility: [
          "A `group` whose name says what the tile shows: the label, the value with its unit, and where the verdict is not OK its words, as in \"p95 latency at 09:50: 498 ms, Alarm limit breached\". A missing value is named \"No value\". The verdict also stands in the tile as a word, so the colour is never alone; the history line is hidden from screen readers.",
          "It announces nothing: a value that changes or a verdict that turns is read when a reader reaches the tile. Where a change must be heard at once, say it in an [Alert](#/alert).",
        ],
        limits: [
          "No trend arrow: a direction from two noisy points is read as information it does not carry; the history line shows the shape.",
          "It fetches and polls nothing: freshness is judged from the `asOf` you give it.",
        ],
        types: ["StatProps"],
        exports: ["Stat", "useFreshness"],
      },
      {
        id: "meter",
        name: "Meter",
        sentence: "A bar that shows a measured share, such as capacity booked or budget used, coloured by your verdict on it (also called a gauge bar or level indicator). Reach for it in lists and tables where a percentage alone is hard to compare.",
        about: [
          "`value` runs from 0 to 1 and is clamped outside; say the true figure beside the bar where it can pass 100 %.",
          "The `tone` is your assessment, since only you know whether 90 % is good or bad; the bar never colours itself by height. Keep the number or a word beside it so the colour is never alone.",
          "The role `meter` needs a name from you: `label` says what is measured, and neither the percentage nor a column heading counts as one.",
        ],
        alternatives: [
          { when: "How far a job has come towards its end", use: "progressbar" },
          { when: "One figure read against limits, with its history", use: "stat" },
        ],
        accessibility: [
          "The role `meter`, from 0 to 100, with the whole percentage as its value. It is named by `label`, or by your `aria-labelledby`; without either it is named \"Fill level\", which says nothing about what is measured. The tone is not read out: say the verdict in a word beside the bar.",
          "It is no live region: a new value is read when a reader reaches the bar. Under forced colours the track takes an edge and the fill the system's selection colour, whatever its tone.",
        ],
        limits: [
          "No limit marks, target tick or scale on the bar; for a value against limits use a [Stat](#/stat).",
        ],
        types: ["MeterProps"],
        exports: ["Meter"],
      },
      {
        id: "sparkline",
        name: "Sparkline",
        sentence: "A small line of a history, at the height of a line of text, without axes or labels (also called a micro chart). Reach for it beside a value or in a table cell, where the shape of the last hours tells more than the figure alone.",
        about: [
          "It needs at least two values; with fewer it draws nothing. The line is ink, not meaning: the `accent` tone is for picking out one line among several, never for a verdict.",
        ],
        alternatives: [
          { when: "A figure with its verdict and a history beneath", use: "stat" },
          { when: "Axes, values, limits or several series", use: "`Line` from @umriss-ui/charts" },
        ],
        limits: [
          "No axes, labels, tooltip or points to hover: the value stands beside it.",
        ],
        types: ["SparklineProps"],
        exports: ["Sparkline"],
      },
    ],
  },
  apiIndexRubric("@umriss-ui/core", {
    DEFAULT_WORDING: "the table [Wording](#/language/wording) on the Language page",
    GERMAN_WORDING: "the table [Wording](#/language/wording) on the Language page",
    DEFAULT_FORMATS: "the table [Formats](#/language/format) on the Language page",
    GERMAN_FORMATS: "the table [Formats](#/language/format) on the Language page",
  }),
];

/* The addresses follow from the outline; their format is known to the shell
   (`@umriss-ui/demo`, `outline.ts`) and to nobody else. */
export const ADDRESSES = addresses(OUTLINE);
export const { ALL_PAGES, placeOf, addressOf, fromPlace } = ADDRESSES;
