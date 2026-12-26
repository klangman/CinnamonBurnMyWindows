#!/bin/bash
# Records the size/state of the next window that opens, and of the Burn My Windows
# effect running on it, for 4 seconds. Changes nothing; only prints a log.
# Usage: ./bmw-window-trace.sh [command]     (default: velocitty)
CMD=${1:-velocitty}
ev() { gdbus call --session --dest org.Cinnamon --object-path /org/Cinnamon --method org.Cinnamon.Eval "$1"; }

read -r -d '' JS <<'EOF'
(function() {
  const GLib = imports.gi.GLib;
  const T = global._bmwTrace = {log: [], done: false};
  const t0 = GLib.get_monotonic_time();
  const st = global.stage;
  T.log.push('cinnamon ' + imports.misc.config.PACKAGE_VERSION +
    (imports.gi.Meta.is_wayland_compositor() ? ' wayland' : ' x11') +
    ' stage ' + st.width + 'x' + st.height + ' ui_scale ' + global.ui_scale +
    ' monitors ' + imports.ui.main.layoutManager.monitors.map(m => m.width + 'x' + m.height + '+' + m.x + '+' + m.y).join(' '));
  const R = r => r.width + 'x' + r.height + '+' + r.x + '+' + r.y;
  const finish = () => { T.done = true; };
  const id = global.display.connect('window-created', (d, w) => {
    global.display.disconnect(id);
    let last = '';
    const sample = (tag) => {
      let s;
      try {
        const a = w.get_compositor_private();
        if (!a) { s = 'no actor'; }
        else {
          const c = a._bmwEffectContainer || a;
          const e = c.get_effect('burn-my-windows-effect');
          let fx = 'none';
          if (e) {
            let tex = '?';
            try { const [ok, r] = e.get_target_rect(); tex = ok ? Math.round(r.get_width()) + 'x' + Math.round(r.get_height()) : 'null'; } catch (x) {}
            fx = e._nick + ' on ' + (c === a ? 'window ' : 'canvas ') + R(c) + ' scale ' + a.scale_x.toFixed(2) + ',' + a.scale_y.toFixed(2) + ' texture ' + tex;
          }
          s = 'max=' + w.get_maximized() + ' fs=' + w.fullscreen + ' frame=' + R(w.get_frame_rect()) +
              ' buffer=' + R(w.get_buffer_rect()) + ' actor=' + R(a) + ' visible=' + a.visible +
              ' opacity=' + a.opacity + ' effect: ' + fx;
        }
      } catch (x) { s = 'error ' + x; }
      if (s !== last || tag) {
        last = s;
        T.log.push(((GLib.get_monotonic_time() - t0) / 1000).toFixed(0) + 'ms ' + (tag ? '[' + tag + '] ' : '') + s);
      }
    };
    T.log.push('window ' + w.get_wm_class() + ' type ' + w.get_window_type());
    sample('created');
    const a = w.get_compositor_private();
    if (a) { try { const f = a.connect('first-frame', () => { a.disconnect(f); sample('first-frame'); }); } catch (x) {} }
    const start = GLib.get_monotonic_time();
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, 8, () => {
      sample('');
      if (GLib.get_monotonic_time() - start < 4000000) return true;
      finish();
      return false;
    });
  });
  return 'armed';
})()
EOF

ev "$JS" | grep -q armed || { echo "Could not reach Cinnamon's Eval method."; exit 1; }
setsid "$CMD" >/dev/null 2>&1 &
sleep 7
ev "global._bmwTrace.log.join('@@')" | sed "s/@@/\n/g"
ev "delete global._bmwTrace; 0" >/dev/null
