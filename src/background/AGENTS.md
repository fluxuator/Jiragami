# Toolbar icon

- Twelve colors (`ACTIVE_ICON_THEMES` in `shared/icon-themes.ts`). The gray frame is shared:
  `public/icons/frames/<size>/00.png`. The other frames are `public/icons/<color>/<size>/01..15.png` (15 is the
  color). Sizes 16 to 48 are for the toolbar, 128 for the store icon and the sharp preview on the settings page.
  `<color>/icon.svg` is the static picture on the settings page. Copy the supplied files as they are. Mist is a legacy
  color without frames: a saved Mist stays, it is not offered. States: inactive, active and disabled
  (`tab-state.ts`). `icon-animator.ts` plays the frames forward on activation and in reverse on deactivation, from
  the frame that it shows now. The `OFF` badge comes after the last frame. Do not add reverse frames. The design
  sources are in `assets/frames/<color>/`.
