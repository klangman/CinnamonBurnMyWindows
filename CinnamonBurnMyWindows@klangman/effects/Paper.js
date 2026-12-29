//////////////////////////////////////////////////////////////////////////////////////////
//          )                                                   (                       //
//       ( /(   (  (               )    (       (  (  (         )\ )    (  (            //
//       )\()) ))\ )(   (         (     )\ )    )\))( )\  (    (()/( (  )\))(  (        //
//      ((_)\ /((_|()\  )\ )      )\  '(()/(   ((_)()((_) )\ )  ((_)))\((_)()\ )\       //
//      | |(_|_))( ((_)_(_/(    _((_))  )(_))  _(()((_|_)_(_/(  _| |((_)(()((_|(_)      //
//      | '_ \ || | '_| ' \))  | '  \()| || |  \ V  V / | ' \)) _` / _ \ V  V (_-<      //
//      |_.__/\_,_|_| |_||_|   |_|_|_|  \_, |   \_/\_/|_|_||_|\__,_\___/\_/\_//__/      //
//                                 |__/                                                 //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: Kevin Langman <klangman@gmail.com>
// SPDX-License-Identifier: GPL-3.0-or-later

'use strict';

// The modules this file needs are handed in by extension.js through setModules(): the
// file is shared by the Cinnamon 6.2 code (old module loader) and the 6.7.6+ code
// (native importer), so it doesn't import them itself.
let ShaderFactory = null, ShouldAnimateManager = null, getIcon = null;
function setModules(modules) {
  ({ShaderFactory, ShouldAnimateManager, getIcon} = modules);
}
const Clutter = imports.gi.Clutter;
const Cogl = imports.gi.Cogl;
const St = imports.gi.St;

const Gettext = imports.gettext;
const GLib = imports.gi.GLib;
const UUID = "CinnamonBurnMyWindows@klangman";

Gettext.bindtextdomain(UUID, GLib.get_user_data_dir() + "/locale");

function _(text) {
  let locText = Gettext.dgettext(UUID, text);
  if (locText == text) {
    locText = window._(text);
  }
  return locText;
}

//////////////////////////////////////////////////////////////////////////////////////////
// Paper: the window is a sheet of paper which gets crumpled into a ball. The ball is   //
// tossed up a bit and falls off the bottom of the screen. Opening plays it backwards.  //
// If the window is minimized, the ball is tossed to the window's button in the panel   //
// instead, and it comes back from there.                                               //
//                                                                                      //
// The crumpling is a simulation which has been baked into two images (paper-uv.png and //
// paper-light.jpg), see resources/shaders/paper.frag. It's mirrored at random, so there//
// are four different looks.                                                            //
//                                                                                      //
// This effect needs GLSLEffect.get_pipeline() (Cinnamon 6.7.6+) to use the images.     //
//////////////////////////////////////////////////////////////////////////////////////////

// The parts of the animation, as fractions of the total time.
const CRUMPLE_END = 0.62;  // The ball is finished ...
const FALL_START  = 0.70;  // ... and starts to fall.

const BALL_RADIUS = 0.36;  // Upper bound of the ball's size (+ shadow), in sheet units.
const BALL_SIZE   = 0.51;  // Diameter of the ball, in sheet units.
const FALL_ANGLE  = -1.1;  // How far the ball rotates while falling, in radians.

// How high the ball is tossed before it falls: relative to the ball's size (in sheet
// units), but never more than this many logical pixels.
const TOSS_HEIGHT     = 0.07;
const TOSS_HEIGHT_MAX = 45;

// The same if the ball is tossed to the panel, relative to the distance.
const ICON_TOSS_HEIGHT     = 0.15;
const ICON_TOSS_HEIGHT_MAX = 150;
const ICON_ANGLE           = 1.9;   // How far the ball rotates on its way, in radians.
const ICON_BALL_SIZE       = 0.8;   // Size of the ball at the panel, relative to the icon.
const ICON_VANISH          = 0.88;  // When the ball starts to vanish in the icon (0 .. 1).

// The bounding box of the sheet in each baked frame: center x, center y, half width, half
// height. In sheet units, the flat sheet is 1.6 x 1.0 large.
const BOXES = [
  [0.0000, 0.0000, 0.8982, 0.5614], [-0.0029, 0.0003, 0.8954, 0.5614],
  [-0.0120, 0.0007, 0.8859, 0.5618], [-0.0307, 0.0029, 0.8640, 0.5612],
  [-0.0503, 0.0064, 0.8406, 0.5609], [-0.0533, 0.0100, 0.8238, 0.5609],
  [-0.0507, 0.0123, 0.7987, 0.5606], [-0.0437, 0.0143, 0.7800, 0.5605],
  [-0.0306, 0.0163, 0.7645, 0.5609], [-0.0192, 0.0181, 0.7460, 0.5616],
  [-0.0121, 0.0202, 0.7225, 0.5624], [-0.0082, 0.0222, 0.6966, 0.5623],
  [-0.0050, 0.0233, 0.6709, 0.5619], [-0.0016, 0.0237, 0.6456, 0.5612],
  [0.0009, 0.0230, 0.6185, 0.5602], [0.0031, 0.0228, 0.5907, 0.5596],
  [0.0040, 0.0226, 0.5619, 0.5589], [0.0056, 0.0221, 0.5357, 0.5571],
  [0.0062, 0.0213, 0.5067, 0.5534], [0.0080, 0.0178, 0.4774, 0.5436],
  [0.0024, 0.0168, 0.4577, 0.5303], [-0.0010, 0.0152, 0.4429, 0.5189],
  [-0.0024, 0.0151, 0.4300, 0.5109], [-0.0026, 0.0114, 0.4174, 0.5017],
  [-0.0051, 0.0097, 0.4039, 0.4882], [-0.0081, 0.0103, 0.3908, 0.4711],
  [-0.0060, 0.0095, 0.3756, 0.4542], [-0.0040, 0.0072, 0.3619, 0.4429],
  [-0.0015, 0.0106, 0.3508, 0.4242], [-0.0011, 0.0212, 0.3397, 0.3974],
  [-0.0033, 0.0178, 0.3316, 0.3879], [-0.0059, 0.0200, 0.3251, 0.3716],
  [-0.0069, 0.0286, 0.3193, 0.3481], [-0.0059, 0.0309, 0.3152, 0.3319],
  [-0.0050, 0.0287, 0.3118, 0.3214], [-0.0043, 0.0276, 0.3072, 0.3102],
  [-0.0038, 0.0271, 0.3035, 0.3005], [-0.0048, 0.0261, 0.3003, 0.2865],
  [-0.0038, 0.0280, 0.2937, 0.2777], [-0.0050, 0.0236, 0.2874, 0.2750],
  [-0.0061, 0.0204, 0.2814, 0.2713], [-0.0071, 0.0142, 0.2756, 0.2729],
  [-0.0054, 0.0111, 0.2726, 0.2714], [-0.0053, 0.0102, 0.2692, 0.2695],
  [-0.0067, 0.0095, 0.2673, 0.2693], [-0.0069, 0.0096, 0.2671, 0.2692],
  [-0.0071, 0.0098, 0.2669, 0.2691], [-0.0072, 0.0100, 0.2669, 0.2690]
];

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function randomSign() {
  return Math.random() < 0.5 ? 1 : -1;
}

function loadTexture(name) {
  // St.TextureCache loads (and caches) the image as a Cogl texture.
  return St.TextureCache.get_default().load_file_simple(
    GLib.get_user_data_dir() + '/cinnamon/extensions/' + UUID +
    '/resources/img/' + name).get_content().get_texture();
}

// Where the visible window is inside its actor: x, y, width, height.
function getFrameInActor(actor) {
  const f = actor.meta_window.get_frame_rect();
  return [f.x - actor.x, f.y - actor.y, f.width, f.height];
}

function isMinimizeEvent(event) {
  const {Minimize, Unminimize} = ShouldAnimateManager.Events;
  return event === Minimize || event === Unminimize;
}

// The position of the ball if it's tossed: it rises by `height`, and has fallen by
// `distance` (relative to the start, negative if the target is above) once t is 1. This is a
// single arc with constant gravity.
function getArc(height, distance, t) {
  const speed = 2 * (height + Math.sqrt(Math.max(0, height * (height + distance))));
  return ((distance + speed) * t - speed) * t;
}

// The effect class can be used to get some metadata (like the effect's name or supported
// GNOME Shell versions), to initialize the respective page of the settings dialog, as
// well as to create the actual shader for the effect.
var Effect = class Effect {

  // The constructor creates a ShaderFactory which will be used by extension.js to create
  // shader instances for this effect. The shaders will be automagically created using the
  // GLSL file in resources/shaders/<nick>.glsl. The callback will be called for each
  // newly created shader instance.
  constructor() {
    this.shaderFactory = new ShaderFactory(Effect.getNick(), (shader) => {
      if (!this._uvTexture) {
        this._uvTexture    = loadTexture('paper-uv.png');
        this._lightTexture = loadTexture('paper-light.jpg');
      }

      // Store uniform locations of newly created shaders.
      shader._uUvTexture    = shader.get_uniform_location('uUvTexture');
      shader._uLightTexture = shader.get_uniform_location('uLightTexture');
      shader._uBackColor    = shader.get_uniform_location('uBackColor');
      shader._uWinSize      = shader.get_uniform_location('uWinSize');
      shader._uFrameRect    = shader.get_uniform_location('uFrameRect');
      shader._uCenter       = shader.get_uniform_location('uCenter');
      shader._uSheetScale   = shader.get_uniform_location('uSheetScale');
      shader._uAngle        = shader.get_uniform_location('uAngle');
      shader._uMirror       = shader.get_uniform_location('uMirror');
      shader._uCrumple      = shader.get_uniform_location('uCrumple');
      shader._uTileA        = shader.get_uniform_location('uTileA');
      shader._uTileB        = shader.get_uniform_location('uTileB');
      shader._uTileMix      = shader.get_uniform_location('uTileMix');
      shader._uBox          = shader.get_uniform_location('uBox');

      // Write all uniform values at the start of each animation.
      shader.connect('begin-animation', (shader, settings, forOpening, testMode, actor) => {
        const c = Clutter.Color.from_string(settings.getValue('paper-back-color'))[1];

        // The crumpling can be mirrored along both axes, so there are four different looks.
        const mirror = testMode ? [1, 1] : [randomSign(), randomSign()];

        // clang-format off
        shader.set_uniform_float(shader._uBackColor, 4, [c.red / 255, c.green / 255, c.blue / 255, 1]);
        shader.set_uniform_float(shader._uMirror,    2, mirror);
        // clang-format on

        // A closing window's geometry is read only once, as Muffin may change it while the
        // window is being removed. An opening window may still be moved or resized.
        shader._paperActor   = actor;
        shader._paperOpening = forOpening;
        shader._paperAngle   = FALL_ANGLE * mirror[0];
        shader._paperToss    = TOSS_HEIGHT_MAX * shader.getUiScale(actor);
        shader._paperGeo     = this._getGeometry(actor);

        // The center (in stage coordinates) and size of the window's button in the panel.
        shader._paperIcon = null;
        if (isMinimizeEvent(shader._bmwEvent)) {
          const icon        = getIcon(actor, shader._bmwEvent);
          shader._paperIcon = {
            x: icon.x + icon.width / 2,
            y: icon.y + icon.height / 2,
            size: Math.max(8, Math.min(icon.width, icon.height)),
            height: ICON_TOSS_HEIGHT_MAX * shader.getUiScale(actor)
          };
        }
      });

      shader.connect('update-animation', (shader, progress) => {
        this._update(shader, progress);
      });

      shader.connect('end-animation', (shader) => {
        shader._paperActor = null;
      });
    });
  }

  // The size of the window's actor, the visible window in it and how far the ball has to
  // fall until it's off the screen.
  _getGeometry(actor) {
    const [x, y, w, h] = getFrameInActor(actor);
    const ballScale    = Math.sqrt(w / 1.6 * h);
    return {
      size: [actor.width, actor.height],
      frame: [x, y, w, h],
      ballScale,
      center: [actor.x + x + w / 2, actor.y + y + h / 2],  // On the stage.
      fall: global.stage.height - (actor.y + y + h / 2) + BALL_RADIUS * ballScale
    };
  }

  // Called once a frame. For opening windows, everything runs backwards: the ball is thrown
  // up from below the screen and unfolds.
  _update(shader, progress) {
    if (shader._paperOpening && shader._paperActor) {
      shader._paperGeo = this._getGeometry(shader._paperActor);
    }
    const geo = shader._paperGeo;
    if (!geo) return;

    const t       = shader._paperOpening ? 1 - progress : progress;
    const u       = Math.min(1, t / CRUMPLE_END);
    const crumple = mix(u, smoothstep(0, 1, u), 0.75);
    const fall    = Math.max(0, (t - FALL_START) / (1 - FALL_START));

    // The two baked frames to blend.
    const pos     = crumple * (BOXES.length - 1);
    const tile    = Math.min(BOXES.length - 2, Math.floor(pos));
    const tileMix = pos - tile;
    const box     = BOXES[tile].map((v, i) => mix(v, BOXES[tile + 1][i], tileMix));

    // The sheet has the window's shape in the beginning, but the ball should be round.
    const [x, y, w, h] = geo.frame;
    const round        = smoothstep(0.1, 0.8, crumple);
    const scale        = [mix(w / 1.6, geo.ballScale, round), mix(h, geo.ballScale, round)];

    const center = [x + w / 2, y + h / 2];
    let angle    = shader._paperAngle * fall;

    if (shader._paperIcon) {
      // The ball is tossed to the window's button in the panel and gets as small as it.
      const icon = shader._paperIcon;
      const dx   = icon.x - geo.center[0];
      const dy   = icon.y - geo.center[1];

      // It must neither leave the screen at the top nor miss an icon which is above.
      const height = Math.max(0, -dy, Math.min(icon.height, geo.center[1],
                                               ICON_TOSS_HEIGHT * Math.hypot(dx, dy)));
      center[0] += dx * fall;
      center[1] += getArc(height, dy, fall);
      angle = (dx < 0 ? -1 : 1) * ICON_ANGLE * fall;

      const endSize = Math.min(1, ICON_BALL_SIZE * icon.size / (BALL_SIZE * geo.ballScale));
      const size    = Math.pow(endSize, fall) * (1 - 0.95 * smoothstep(ICON_VANISH, 1, fall));
      scale[0] *= size;
      scale[1] *= size;
    } else {
      // The ball is tossed up a bit and then falls off the screen.
      const height = Math.min(shader._paperToss, TOSS_HEIGHT * geo.ballScale);
      center[1] += getArc(height, geo.fall, fall);
    }

    // clang-format off
    shader.set_uniform_float(shader._uWinSize,    2, geo.size);
    shader.set_uniform_float(shader._uFrameRect,  4, geo.frame);
    shader.set_uniform_float(shader._uCenter,     2, center);
    shader.set_uniform_float(shader._uSheetScale, 2, scale);
    shader.set_uniform_float(shader._uAngle,      1, [angle]);
    shader.set_uniform_float(shader._uCrumple,    1, [crumple]);
    shader.set_uniform_float(shader._uTileA,      1, [tile]);
    shader.set_uniform_float(shader._uTileB,      1, [tile + 1]);
    shader.set_uniform_float(shader._uTileMix,    1, [tileMix]);
    shader.set_uniform_float(shader._uBox,        4, box);
    // clang-format on

    const pipeline = shader.get_pipeline();
    const {LINEAR, NEAREST} = Cogl.PipelineFilter;
    const CLAMP             = Cogl.PipelineWrapMode.CLAMP_TO_EDGE;

    pipeline.set_layer_filters(0, LINEAR, LINEAR);

    // The bits of the sheet positions must not be interpolated.
    pipeline.set_layer_texture(1, this._uvTexture);
    pipeline.set_layer_filters(1, NEAREST, NEAREST);
    pipeline.set_layer_wrap_mode(1, CLAMP);
    pipeline.set_uniform_1i(shader._uUvTexture, 1);

    pipeline.set_layer_texture(2, this._lightTexture);
    pipeline.set_layer_filters(2, LINEAR, LINEAR);
    pipeline.set_layer_wrap_mode(2, CLAMP);
    pipeline.set_uniform_1i(shader._uLightTexture, 2);
  }

  // ---------------------------------------------------------------------------- metadata

  // This effect is only available on GNOME Shell 40+.
  static getMinShellVersion() {
    return [40, 0];
  }

  // This will be called in various places where a unique identifier for this effect is
  // required. It should match the prefix of the settings keys which store whether the
  // effect is enabled currently (e.g. '*-enable-effect'), and its animation time
  // (e.g. '*-animation-time').
  static getNick() {
    return 'paper';
  }

  // This will be shown in the sidebar of the preferences dialog as well as in the
  // drop-down menus where the user can choose the effect.
  static getLabel() {
    return _('Paper');
  }

  // -------------------------------------------------------------------- API for prefs.js

  // This is called by the preferences dialog whenever a new effect profile is loaded. It
  // binds all user interface elements to the respective settings keys of the profile.
  static bindPreferences(dialog) {
    dialog.bindAdjustment('paper-animation-time');
    dialog.bindColorButton('paper-back-color');
  }

  // ---------------------------------------------------------------- API for extension.js

  // The getActorScale() is called from extension.js to adjust the actor's size during the
  // animation. This is useful if the effect requires drawing something beyond the usual
  // bounds of the actor. This only works for GNOME 3.38+.
  static getActorScale(settings, forOpening, actor, event) {
    if (isMinimizeEvent(event)) {
      // Everything between the window and its button in the panel. The canvas is centered on
      // the window. The ball may be tossed up to the top of the screen.
      const icon = getIcon(actor, event);
      const x    = actor.x + actor.width / 2;
      const y    = actor.y + actor.height / 2;
      const dx   = Math.abs(icon.x + icon.width / 2 - x) + icon.width;
      const dy   = Math.max(Math.abs(icon.y + icon.height / 2 - y) + icon.height, y);
      return {
        x: Math.max(1.5, 2 * dx / actor.width),
        y: Math.max(1.5, 2 * dy / actor.height)
      };
    }

    // The ball falls off the screen, wherever the window is.
    return {x: 1.5, y: 2.0 * Math.max(1.0, global.stage.height / actor.height)};
  }

  // The getSFX() is called from extension.js to get the sound effect file for this effect
  static getSFX(settings, forOpening) {
     if (forOpening) {
        return settings.getValue("paper-open-sound");
     } else {
        return settings.getValue("paper-close-sound");
     }
  }
}
