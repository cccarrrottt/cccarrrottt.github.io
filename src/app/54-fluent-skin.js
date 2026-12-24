/* =========================================================================
   THE FLUENT LOOK, TO COMPARE
   The proposed style laid over the page and taken off again, so the two can
   be weighed on the same chart: Fluent 2's greys, type and keys, the bar in
   two rows with words on its keys, the drawers' tabs as a rail, and
   Microsoft's Fluent UI System Icons (MIT, see NOTICE) in place of ours.
   Only the page around the chart changes; what is drawn stays as it was. */
const SKIN_KEY = 'rizomatica.skin';
// Each key's icon, by the control that wears it: `id`, or `id.class` for a
// key with two (the theme's sun and moon), and the search and undo by place.
const FLUENT_ICONS = {
  'themeToggle.theme-sun': 'M10 2c.28 0 .5.22.5.5v1a.5.5 0 0 1-1 0v-1c0-.28.22-.5.5-.5m0 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8m0-1a3 3 0 1 1 0-6 3 3 0 0 1 0 6m7.5-2.5a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1zM10 16c.28 0 .5.22.5.5v1a.5.5 0 0 1-1 0v-1c0-.28.22-.5.5-.5m-6.5-5.5a.5.5 0 0 0 0-1H2.46a.5.5 0 0 0 0 1zm.65-6.35c.2-.2.5-.2.7 0l1 1a.5.5 0 1 1-.7.7l-1-1a.5.5 0 0 1 0-.7m.7 11.7a.5.5 0 0 1-.7-.7l1-1a.5.5 0 0 1 .7.7zm11-11.7a.5.5 0 0 0-.7 0l-1 1a.5.5 0 0 0 .7.7l1-1a.5.5 0 0 0 0-.7m-.7 11.7a.5.5 0 0 0 .7-.7l-1-1a.5.5 0 0 0-.7.7z',
  'themeToggle.theme-moon': 'M15.5 13.5A6.98 6.98 0 0 1 4 14.39c2.83-1.09 4.56-2.42 5.6-4.4 1.04-2 1.33-4.16.75-6.9q1.36.17 2.58.87a7 7 0 0 1 2.55 9.54M5.45 16.92A7.98 7.98 0 1 0 9.88 2.04a.6.6 0 0 0-.61.73c.69 2.82.43 4.88-.55 6.76-.94 1.78-2.55 3.03-5.55 4.1a.6.6 0 0 0-.3.9 8 8 0 0 0 2.59 2.39',
  'lodToggle': 'M10.5 3.12a1 1 0 0 0-1 0L3.47 6.64a1 1 0 0 0 0 1.72l6.02 3.5a1 1 0 0 0 1 0l6.01-3.5a1 1 0 0 0 0-1.72zm-1 1.16a1 1 0 0 1 1 0L16 7.5l-5.5 3.2a1 1 0 0 1-1 0L3.99 7.5zM3.06 9.65l6.44 3.62a1 1 0 0 0 .98 0l6.44-3.62a1 1 0 0 1-.42 1.26l-6 3.5a1 1 0 0 1-1.01 0l-6.01-3.5a1 1 0 0 1-.42-1.26m0 2.45 6.44 3.63a1 1 0 0 0 .98 0l6.44-3.63a1 1 0 0 1-.42 1.26l-6 3.5a1 1 0 0 1-1.01 0l-6.01-3.5a1 1 0 0 1-.42-1.26',
  'minimapToggle': 'M17.73 3.06a.5.5 0 0 1 .27.44V13a.5.5 0 0 1-.21.41l-5 3.5a.5.5 0 0 1-.58 0l-4.71-3.3-4.71 3.3A.5.5 0 0 1 2 16.5V7a.5.5 0 0 1 .21-.41l5-3.5a.5.5 0 0 1 .58 0l4.71 3.3 4.71-3.3a.5.5 0 0 1 .52-.03M12 7.26l-4-2.8v8.28l4 2.8zm1 8.28 4-2.8V4.46l-4 2.8zm-6-2.8V4.46l-4 2.8v8.28z',
  'readerToggle': 'M3.26 11.6A7 7 0 0 1 10 6c3.2 0 6.06 2.33 6.74 5.6a.5.5 0 0 0 .98-.2A8 8 0 0 0 10 5a8 8 0 0 0-7.72 6.4.5.5 0 0 0 .98.2M10 8a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7m-2.5 3.5a2.5 2.5 0 1 1 5 0 2.5 2.5 0 0 1-5 0',
  'studioToggle': 'M17.22 8.69a1.5 1.5 0 0 1 0 2.62l-10 5.5A1.5 1.5 0 0 1 5 15.5v-11A1.5 1.5 0 0 1 7.22 3.2zm-.48 1.75a.5.5 0 0 0 0-.88l-10-5.5A.5.5 0 0 0 6 4.5v11c0 .38.4.62.74.44z',
  'filesToggle': 'M4.5 3A2.5 2.5 0 0 0 2 5.5v9A2.5 2.5 0 0 0 4.5 17h11a2.5 2.5 0 0 0 2.5-2.5v-7A2.5 2.5 0 0 0 15.5 5H9.7L8.23 3.51A1.8 1.8 0 0 0 6.98 3zM3 5.5C3 4.67 3.67 4 4.5 4h2.48q.32 0 .53.22L8.8 5.5 7.44 6.85a.5.5 0 0 1-.35.15H3zM3 8h4.09c.4 0 .78-.16 1.06-.44L9.7 6h5.79c.83 0 1.5.67 1.5 1.5v7c0 .83-.67 1.5-1.5 1.5h-11A1.5 1.5 0 0 1 3 14.5z',
  'commentsToggle': 'M10.48 13.84h4.92c.9 0 1.6-.71 1.6-1.56V5.57C17 4.7 16.3 4 15.4 4H4.6C3.7 4 3 4.71 3 5.57v6.7c0 .86.7 1.57 1.6 1.57h1.6V17zM6.8 17.8a1 1 0 0 1-1.4-.2 1 1 0 0 1-.2-.59v-2.17h-.6A2.6 2.6 0 0 1 2 12.28V5.57A2.6 2.6 0 0 1 4.6 3h10.8C16.84 3 18 4.15 18 5.57v6.7a2.6 2.6 0 0 1-2.6 2.57h-4.59z',
  'fileToggle': 'M6 2a2 2 0 0 0-2 2v5.2q.49-.13 1-.18V4a1 1 0 0 1 1-1h4v3.5c0 .83.67 1.5 1.5 1.5H15v8a1 1 0 0 1-1 1h-3.6q-.27.54-.66 1H14a2 2 0 0 0 2-2V7.41c0-.4-.16-.78-.44-1.06l-3.91-3.91A1.5 1.5 0 0 0 10.59 2zm8.8 5h-3.3a.5.5 0 0 1-.5-.5V3.2zM5.5 19a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9m-2.35-4.15a.5.5 0 0 1 .7-.7L5 15.29V12.5a.5.5 0 0 1 1 0v2.8l1.15-1.15a.5.5 0 0 1 .7.7l-2 2a.5.5 0 0 1-.35.15.5.5 0 0 1-.35-.14z',
  'aboutToggle': 'M10.5 8.91a.5.5 0 0 0-1 .09v4.6a.5.5 0 0 0 1-.1V8.91m.3-2.16a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0M18 10a8 8 0 1 0-16 0 8 8 0 0 0 16 0M3 10a7 7 0 1 1 14 0 7 7 0 0 1-14 0',
  'search': 'M13.73 14.44a6.5 6.5 0 1 1 .7-.7l3.42 3.4a.5.5 0 0 1-.63.77l-.07-.06zm-.71-.71A5.5 5.5 0 0 0 15 9.5a5.5 5.5 0 1 0-1.98 4.23',
  'undo': 'M5 2.5a.5.5 0 0 0-1 0v4.9c0 .33.27.6.6.6h4.9a.5.5 0 0 0 0-1H5.9l3.48-3.02a4 4 0 0 1 5.25 6.04l-8.17 7.1a.5.5 0 0 0 .65.76l8.17-7.1a5 5 0 0 0-6.56-7.55L5 6.46z',
  'redo': 'M15 2.5a.5.5 0 0 1 1 0v4.9a.6.6 0 0 1-.6.6h-4.9a.5.5 0 0 1 0-1h3.6l-3.48-3.02a4 4 0 1 0-5.24 6.04l8.17 7.1a.5.5 0 1 1-.66.76l-8.17-7.1a5 5 0 1 1 6.56-7.55L15 6.46z',
  'guideToggle': 'M10.5 18a.5.5 0 0 1-.5-.5V16H8a2 2 0 0 1-2-2v-1c0-1.1.9-2 2-2h2V9H6a2 2 0 0 1-2-2V6c0-1.1.9-2 2-2h4V2.5a.5.5 0 0 1 1 0V4h4a2 2 0 0 1 2 2v1a2 2 0 0 1-2 2h-4v2h2a2 2 0 0 1 2 2v1a2 2 0 0 1-2 2h-2v1.5a.5.5 0 0 1-.5.5M6 5a1 1 0 0 0-1 1v1a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1zm2 7a1 1 0 0 0-1 1v1a1 1 0 0 0 1 1h5a1 1 0 0 0 1-1v-1a1 1 0 0 0-1-1z',
  'hopsToggle': 'M14.31 3.15a.5.5 0 0 0-.7.7l2.64 2.65H12A2.5 2.5 0 0 0 9.5 9v2c0 .83-.67 1.5-1.5 1.5h-.04a3 3 0 1 0 0 1H8a2.5 2.5 0 0 0 2.5-2.5V9c0-.83.67-1.5 1.5-1.5h4.25l-2.64 2.65a.5.5 0 1 0 .7.7l3.5-3.5a.5.5 0 0 0 0-.7zM7 13a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  'gridToggle': 'M7.5 11c.83 0 1.5.67 1.5 1.5v4c0 .83-.67 1.5-1.5 1.5h-4A1.5 1.5 0 0 1 2 16.5v-4c0-.83.67-1.5 1.5-1.5zm9 0c.83 0 1.5.67 1.5 1.5v4c0 .83-.67 1.5-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5v-4c0-.83.67-1.5 1.5-1.5zm-9 1h-4a.5.5 0 0 0-.5.5v4c0 .28.22.5.5.5h4a.5.5 0 0 0 .5-.5v-4a.5.5 0 0 0-.5-.5m9 0h-4a.5.5 0 0 0-.5.5v4c0 .28.22.5.5.5h4a.5.5 0 0 0 .5-.5v-4a.5.5 0 0 0-.5-.5m-9-10C8.33 2 9 2.67 9 3.5v4C9 8.33 8.33 9 7.5 9h-4A1.5 1.5 0 0 1 2 7.5v-4C2 2.67 2.67 2 3.5 2zm9 0c.83 0 1.5.67 1.5 1.5v4c0 .83-.67 1.5-1.5 1.5h-4A1.5 1.5 0 0 1 11 7.5v-4c0-.83.67-1.5 1.5-1.5zm-9 1h-4a.5.5 0 0 0-.5.5v4c0 .28.22.5.5.5h4a.5.5 0 0 0 .5-.5v-4a.5.5 0 0 0-.5-.5m9 0h-4a.5.5 0 0 0-.5.5v4c0 .28.22.5.5.5h4a.5.5 0 0 0 .5-.5v-4a.5.5 0 0 0-.5-.5',
  'inkPen': 'M17.18 2.93a2.97 2.97 0 0 0-4.26-.06l-9.37 9.38q-.5.5-.66 1.2l-.88 3.94a.5.5 0 0 0 .6.6l3.92-.88q.72-.16 1.24-.67l7.98-7.98.34.33a1 1 0 0 1 0 1.42l-.94.94a.5.5 0 0 0 .7.7l.94-.94a2 2 0 0 0 0-2.82l-.33-.34.67-.67a2.97 2.97 0 0 0 .05-4.15m-3.55.65a1.97 1.97 0 0 1 2.79 2.8l-9.36 9.35q-.31.31-.74.4l-3.16.71.7-3.18q.1-.41.4-.7z',
  'inkEraser': 'M11.2 2.44a1.5 1.5 0 0 1 2.12 0l4.24 4.24a1.5 1.5 0 0 1 0 2.12L9.36 17h5.14a.5.5 0 1 1 0 1H7.82a1.5 1.5 0 0 1-1.14-.44l-4.24-4.24a1.5 1.5 0 0 1 0-2.12zm1.41.7a.5.5 0 0 0-.7 0L5.53 9.52l4.95 4.95 6.36-6.36a.5.5 0 0 0 0-.71zM9.78 15.18l-4.95-4.95-1.69 1.69a.5.5 0 0 0 0 .7l4.25 4.25c.2.2.5.2.7 0z',
  'pipetteTool': 'M17.25 2.75a2.6 2.6 0 0 0-3.71 0L12.5 3.8l-.35-.35a1.5 1.5 0 0 0-2.12 0l-.59.59a1.5 1.5 0 0 0 0 2.12l.35.35-6.35 6.35A1.5 1.5 0 0 0 3 13.91v.5l-.96 2.26a1 1 0 0 0 1.32 1.31L5.6 17h.49c.4 0 .78-.16 1.06-.44l6.35-6.35.35.35a1.5 1.5 0 0 0 2.12 0l.59-.58a1.5 1.5 0 0 0 0-2.13l-.35-.35 1.04-1.04a2.6 2.6 0 0 0 0-3.7m-3 .71a1.62 1.62 0 0 1 2.29 2.3l-1.4 1.39a.5.5 0 0 0 0 .7l.71.71c.2.2.2.51 0 .7l-.58.6a.5.5 0 0 1-.71 0l-4.41-4.42a.5.5 0 0 1 0-.7l.58-.59c.2-.2.52-.2.71 0l.7.7a.5.5 0 0 0 .71 0zM12.79 9.5l-6.35 6.35a.5.5 0 0 1-.35.15H5.5a1 1 0 0 0-.2.04l-2.34 1.03 1-2.36a1 1 0 0 0 .04-.2v-.6a.5.5 0 0 1 .15-.35l6.35-6.35z',
  'pipetteReset': 'M16 10A6 6 0 0 0 5.53 6H7.5a.5.5 0 0 1 0 1h-3a.5.5 0 0 1-.5-.5v-3a.5.5 0 0 1 1 0v1.6a7 7 0 1 1-1.98 4.36.5.5 0 0 1 1 .08L4 10a6 6 0 0 0 12 0',
  'areaTool': 'M6 4.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0m11 0a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0m-11 11a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0m11 0a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0M7 4.5c0-.28.22-.5.5-.5h5a.5.5 0 0 1 0 1h-5a.5.5 0 0 1-.5-.5m0 11c0-.28.22-.5.5-.5h5a.5.5 0 0 1 0 1h-5a.5.5 0 0 1-.5-.5m-3-8a.5.5 0 0 1 1 0v5a.5.5 0 0 1-1 0zm11 0a.5.5 0 0 1 1 0v5a.5.5 0 0 1-1 0z',
  'stylePaintTool': 'M5.5 2a.5.5 0 0 0-.5.5V11c0 1.1.9 2 2 2h1v3a2 2 0 1 0 4 0v-3h1a2 2 0 0 0 2-2V2.5a.5.5 0 0 0-.5-.5zm.5 8h8v1a1 1 0 0 1-1 1h-1.5a.5.5 0 0 0-.5.5V16a1 1 0 1 1-2 0v-3.5a.5.5 0 0 0-.5-.5H7a1 1 0 0 1-1-1zm8-1H6V3h4v1.5a.5.5 0 0 0 1 0V3h1v2.5a.5.5 0 0 0 1 0V3h1z',
  'tagsTab': 'M14 7a1 1 0 1 0 0-2 1 1 0 0 0 0 2m-2.87-5a2 2 0 0 0-1.43.58L3.02 9.25a2 2 0 0 0 0 2.83l4.95 4.95a2 2 0 0 0 2.83 0l6.63-6.63A2 2 0 0 0 18 8.98V4.03a2 2 0 0 0-1.99-2zm-.72 1.3a1 1 0 0 1 .71-.3l4.9.03a1 1 0 0 1 .99 1v4.95a1 1 0 0 1-.29.7l-6.63 6.64a1 1 0 0 1-1.41 0l-4.95-4.95a1 1 0 0 1 0-1.41z',
  'refsTab': 'M6 5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v1a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1zm1 0v1h6V5zM4 4v12c0 1.1.9 2 2 2h9.5a.5.5 0 0 0 0-1H6a1 1 0 0 1-1-1h10a1 1 0 0 0 1-1V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2m10-1a1 1 0 0 1 1 1v11H5V4a1 1 0 0 1 1-1z',
  'keyTab': 'M2 4.5c0-.28.22-.5.5-.5h11a.5.5 0 0 1 0 1h-11a.5.5 0 0 1-.5-.5m0 10c0-.28.22-.5.5-.5h10a.5.5 0 0 1 0 1h-10a.5.5 0 0 1-.5-.5M2.5 9a.5.5 0 0 0 0 1h15a.5.5 0 0 0 0-1z',
  'mediaTab': 'M11.5 7.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2M3 6a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zm3-2a2 2 0 0 0-2 2v6q0 .56.28 1.02l3.3-3.31a2 2 0 0 1 2.83 0l3.31 3.3A2 2 0 0 0 14 12V6a2 2 0 0 0-2-2zm3.7 6.41a1 1 0 0 0-1.4 0l-3.32 3.31A2 2 0 0 0 6 14h6a2 2 0 0 0 1.02-.28zM8 17a3 3 0 0 1-2.24-1h6.74a3.5 3.5 0 0 0 3.5-3.5V5.76A3 3 0 0 1 17 8v4.5a4.5 4.5 0 0 1-4.5 4.5z',
};
// The words a key carries in the Fluent bar, where there is room for them.
const FLUENT_LABELS = {
  themeToggle: 'Dark', lodToggle: 'Patches', minimapToggle: 'Overview', readerToggle: 'As a reader',
  studioToggle: 'Scenarios', filesToggle: 'My files', commentsToggle: 'Suggestions', fileToggle: 'Export',
  aboutToggle: 'About', guideToggle: 'Guides', hopsToggle: 'Hops', gridToggle: 'Grid', inkPen: 'Pencil',
  inkEraser: 'Eraser', pipetteTool: 'Eyedropper', areaTool: 'Select', stylePaintTool: 'Style brush'
};
const FLUENT_CSS = `
:root[data-skin="fluent"]{
  --fl-font:'Segoe UI Variable Text','Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,'Noto Sans','Helvetica Neue',Arial,sans-serif,'Noto Color Emoji';
  --fl-bar:#fafafa;--fl-stroke:#e0e0e0;--fl-stroke-2:#d1d1d1;--fl-hover:#f0f0f0;--fl-press:#e0e0e0;
  --fl-text:#242424;--fl-text-2:#424242;--fl-text-3:#616161;--fl-field:#f5f5f5;
  --panel-2:#f5f5f5;--line:#e0e0e0;--ink-dim:#424242;--ink-faint:#707070;
  --shadow:0 8px 16px rgba(0,0,0,0.14),0 0 2px rgba(0,0,0,0.12);
  --head-font:var(--fl-font);
}
:root[data-skin="fluent"][data-theme="dark"]{
  --fl-bar:#292929;--fl-stroke:#3d3d3d;--fl-stroke-2:#525252;--fl-hover:#3d3d3d;--fl-press:#333;
  --fl-text:#fff;--fl-text-2:#d6d6d6;--fl-text-3:#adadad;--fl-field:#1f1f1f;
  --panel-2:#333;--line:#3d3d3d;--ink-dim:#d6d6d6;--ink-faint:#9e9e9e;
  --shadow:0 8px 16px rgba(0,0,0,0.28),0 0 2px rgba(0,0,0,0.24);
}
:root[data-skin="fluent"] svg#canvas{--desk:#f0f0f0;}
:root[data-skin="fluent"] body,
:root[data-skin="fluent"] body :where(:not(#canvas, #canvas *, .brand .mark, .brand .mark *, .note-overlay-body, .note-overlay-body *, .emoji, .lang-chip-label, .tb-caps-glyph, .mini-toolbar [data-wrap])){
  font-family:var(--fl-font) !important;letter-spacing:normal !important;text-transform:none !important;
}
:root[data-skin="fluent"] .topbar{background:var(--fl-bar);border-bottom:1px solid var(--fl-stroke);}
:root[data-skin="fluent"] .brand .mark{font-size:21px;}
:root[data-skin="fluent"] .brand .sub{font-size:12px;color:var(--fl-text-3);}
:root[data-skin="fluent"] .icon-btn,
:root[data-skin="fluent"] .tool-btn,
:root[data-skin="fluent"] .toolrow .topbar-tools button{
  height:32px;min-width:32px;width:auto;padding:0 6px;gap:6px;
  display:inline-flex;align-items:center;justify-content:center;
  background:transparent;border:1px solid transparent;border-radius:4px;box-shadow:none;
  color:var(--fl-text-2);font-size:14px;line-height:20px;
}
:root[data-skin="fluent"] .icon-btn:hover,
:root[data-skin="fluent"] .tool-btn:hover,
:root[data-skin="fluent"] .toolrow .topbar-tools button:hover{background:var(--fl-hover);color:var(--fl-text);border-color:transparent;}
:root[data-skin="fluent"] .icon-btn:active,
:root[data-skin="fluent"] .tool-btn:active,
:root[data-skin="fluent"] .toolrow .topbar-tools button:active{background:var(--fl-press);}
:root[data-skin="fluent"] .icon-btn.active,
:root[data-skin="fluent"] .icon-btn[aria-pressed="true"],
:root[data-skin="fluent"] .tool-btn.active,
:root[data-skin="fluent"] .tool-btn[aria-pressed="true"],
:root[data-skin="fluent"] .toolrow .topbar-tools button[aria-pressed="true"]{
  background:var(--fl-press);color:var(--accent);border-color:transparent;
}
:root[data-skin="fluent"] .toolrow .touch-tools button{border-radius:4px !important;}
:root[data-skin="fluent"] .fl-icon{width:20px !important;height:20px !important;flex:0 0 auto;}
:root[data-skin="fluent"] [data-fl-label]::after{content:attr(data-fl-label);white-space:nowrap;}
:root[data-skin="fluent"] .toolrow-sep{height:20px;background:var(--fl-stroke);margin:0 4px;}
:root[data-skin="fluent"] .search-wrap input{
  height:32px;padding:0 10px 0 36px;font-size:14px;color:var(--fl-text);
  background:var(--fl-field);border:1px solid transparent;border-bottom:1px solid var(--fl-stroke-2);border-radius:4px;
}
:root[data-skin="fluent"] .search-wrap input:focus{background:var(--panel);border-color:var(--fl-stroke-2);border-bottom:2px solid var(--accent);}
:root[data-skin="fluent"] .search-wrap > svg{left:9px;top:6px;width:20px;height:20px;color:var(--fl-text-3);}
:root[data-skin="fluent"] .search-results{border-radius:8px;border-color:var(--fl-stroke);}
:root[data-skin="fluent"] .topbar-stats{flex-direction:row;gap:12px;font-size:12px;color:var(--fl-text-3);}
:root[data-skin="fluent"] .save-btn{width:auto;height:32px;padding:0 16px;border-radius:4px;font-size:14px;font-weight:600;}
:root[data-skin="fluent"] .save-btn:disabled{background:var(--fl-hover);border-color:transparent;color:#bdbdbd;}
:root[data-skin="fluent"] .save-state, :root[data-skin="fluent"] .view-badge{border-radius:4px;font-size:12px;}
:root[data-skin="fluent"] .owner-btn{border-radius:4px;font-size:14px;}
:root[data-skin="fluent"] .owner-avatar{width:32px;height:32px;}
:root[data-skin="fluent"] .coord, :root[data-skin="fluent"] .minimap-float{border-radius:4px;border-color:var(--fl-stroke);}
:root[data-skin="fluent"] .side-tab-body{border-color:var(--fl-stroke);}
@media (min-width: 721px){
  :root[data-skin="fluent"] .topbar{gap:4px 6px;padding:6px 12px 0;}
  :root[data-skin="fluent"] body.read-only .topbar{padding-bottom:0;}
  /* The second row: what was the first row's keys, and then the tools. */
  :root[data-skin="fluent"] .topbar::after{content:'';order:9;flex:0 0 calc(100% + 24px);height:1px;margin:2px -12px 0;background:var(--fl-stroke);}
  :root[data-skin="fluent"] .topbar > .icon-btn{order:10;width:auto;height:32px;margin:4px 0;box-shadow:none;}
  :root[data-skin="fluent"] #studioToggle, :root[data-skin="fluent"] #filesToggle, :root[data-skin="fluent"] #aboutToggle{margin-left:8px;}
  :root[data-skin="fluent"] .toolrow{order:20;flex:1 1 auto;margin:0 0 0 8px;padding:4px 0;border-top:0;background:transparent;
    border-left:1px solid var(--fl-stroke);padding-left:8px;}
  :root[data-skin="fluent"] .search-wrap{flex:1 1 280px;max-width:480px;margin:0 auto;}
  :root[data-skin="fluent"] .save-btn{width:auto;height:32px;}
  :root[data-skin="fluent"] .owner-face > .owner-btn.as-face{width:32px;height:32px;border-radius:4px;}
  :root[data-skin="fluent"] .owner-avatar{width:32px;height:32px;}
  :root[data-skin="fluent"] .save-state{bottom:8px;}
  /* The drawers' tabs as a rail down the edge, each drawer the rail's height. */
  :root[data-skin="fluent"] .side-tabs{top:0;bottom:0;width:48px;background:var(--fl-bar);border-right:1px solid var(--fl-stroke);pointer-events:auto;}
  :root[data-skin="fluent"] .side-tab{position:static;height:auto;}
  :root[data-skin="fluent"] .side-tab-handle,
  :root[data-skin="fluent"] .side-tab.open .side-tab-handle{
    left:4px;width:40px;height:40px;border:0;border-radius:4px;background:transparent;box-shadow:none;color:var(--fl-text-2);
  }
  :root[data-skin="fluent"] #tagsTab{top:6px;}
  :root[data-skin="fluent"] #refsTab{top:50px;}
  :root[data-skin="fluent"] #keyTab{top:94px;}
  :root[data-skin="fluent"] #mediaTab{top:138px;}
  :root[data-skin="fluent"] .side-tab-handle:hover{background:var(--fl-hover);color:var(--fl-text);}
  :root[data-skin="fluent"] .side-tab.open .side-tab-handle{background:var(--fl-press);color:var(--accent);box-shadow:inset 3px 0 0 var(--accent);}
  :root[data-skin="fluent"] .side-tab-handle svg{width:20px;height:20px;}
  :root[data-skin="fluent"] .side-tab-body{left:48px;top:0;bottom:0;width:272px;border:0;border-right:1px solid var(--fl-stroke);
    border-radius:0;box-shadow:4px 0 8px rgba(0,0,0,0.06);}
  :root[data-skin="fluent"] .coord{left:60px;}
  :root[data-skin="fluent"] .minimap-float{left:60px;}
}
@media (max-width: 1279px){
  :root[data-skin="fluent"] [data-fl-label]::after{display:none;}
}
@media (max-width: 1699px){
  :root[data-skin="fluent"] .toolrow [data-fl-label]::after{display:none;}
}
`;

function fluentIconHosts(){
  const found = [];
  for(const key of Object.keys(FLUENT_ICONS)){
    let svg = null;
    if(key === 'search') svg = document.querySelector('.search-wrap > svg');
    else if(key === 'undo' || key === 'redo') svg = document.querySelector('#touchTools [data-act="' + key + '"] svg');
    else{
      const [id, cls] = key.split('.');
      const host = document.getElementById(id);
      svg = host && host.querySelector(cls ? 'svg.' + cls : 'svg');
    }
    if(svg) found.push([svg, FLUENT_ICONS[key]]);
  }
  return found;
}
// Each Fluent icon put in, and the drawing it stands in for.
const skinSwapped = new Map();
let skinStyle = null;
function wearSkin(fluent){
  const root = document.documentElement;
  if(fluent === (root.getAttribute('data-skin') === 'fluent')) return;
  if(fluent){
    skinStyle = document.createElement('style');
    skinStyle.id = 'fluentSkin';
    skinStyle.textContent = FLUENT_CSS;
    document.head.appendChild(skinStyle);
    root.setAttribute('data-skin', 'fluent');
    for(const [old, d] of fluentIconHosts()){
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 20 20');
      svg.setAttribute('fill', 'currentColor');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('class', ((old.getAttribute('class') || '') + ' fl-icon').trim());
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      svg.appendChild(path);
      old.replaceWith(svg);
      skinSwapped.set(svg, old);
    }
    for(const [id, words] of Object.entries(FLUENT_LABELS)){
      const btn = document.getElementById(id);
      if(btn) btn.setAttribute('data-fl-label', words);
    }
  }else{
    for(const [svg, old] of skinSwapped) if(svg.isConnected) svg.replaceWith(old);
    skinSwapped.clear();
    document.querySelectorAll('[data-fl-label]').forEach(b=> b.removeAttribute('data-fl-label'));
    root.removeAttribute('data-skin');
    if(skinStyle) skinStyle.remove();
    skinStyle = null;
  }
  try{ localStorage.setItem(SKIN_KEY, fluent ? 'fluent' : 'classic'); }catch(e){}
  skinToggle.setAttribute('aria-pressed', fluent ? 'true' : 'false');
  // The bar changes height, and the view is sized from what is left.
  window.dispatchEvent(new Event('resize'));
}
const skinToggle = document.createElement('button');
skinToggle.type = 'button';
skinToggle.className = 'icon-btn skin-toggle';
skinToggle.id = 'skinToggle';
skinToggle.textContent = 'Fluent';
skinToggle.title = 'Try the proposed Fluent look; press again for the current one';
skinToggle.setAttribute('aria-pressed', 'false');
skinToggle.onclick = ()=> wearSkin(document.documentElement.getAttribute('data-skin') !== 'fluent');
// Beside About, not with the tools: in the reader's view too, and in reach on a phone.
{
  const about = document.getElementById('aboutToggle');
  if(about) about.after(skinToggle);
  let saved = null;
  try{ saved = localStorage.getItem(SKIN_KEY); }catch(e){}
  if(saved === 'fluent') wearSkin(true);
  else window.dispatchEvent(new Event('resize'));
}
