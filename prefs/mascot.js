// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Adw from 'gi://Adw';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';
import Pango from 'gi://Pango';
import PangoCairo from 'gi://PangoCairo';
import Cairo from 'cairo';

import {gettext as _} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

const WIDGET_WIDTH = 140;
const WIDGET_HEIGHT = 110;
const DRAWING_FIT = 0.74;
const DRAWING_CENTER_Y = -5;
const EASE_MS = 200;
const BLINK_MS = 150;
const BLINK_MIN_MS = 3000;
const BLINK_SPREAD_MS = 3000;
const EPISODE_INTERVAL_MS = 10000;
const WHISTLE_MS = 2500;
const GLANCE_MS = 800;
const SHY_MS = 2500;
const SAND_FADE_MS = 1000;
const HAPPY_MS = 2000;
const HOP_MS = 400;
const HEARTS_RISE_MS = 1500;
const SCUFF_COUNT = 3;
const GAZE_RANGE_X = 4;
const GAZE_RANGE_Y = 4.5;
const SAND_HEART_LENGTH = 52;
const CLOUD_BUMPS = [[-38, 8, 26], [-12, -14, 32], [22, -8, 28], [44, 10, 22]];
const RISING_HEARTS = [[-30, -52, 12, 0.9], [8, -66, 16, 1.0], [40, -48, 10, 0.7]];
const SAND_DOTS = [[22, 5], [25, 8], [47, 6], [44, 3]];
const CLOUD_FILL_DARK = [0.9333, 0.9529, 0.9804];
const CLOUD_FILL_LIGHT = [1, 1, 1];
const OUTLINE_COLOR = [0.549, 0.6196, 0.7216];
const PUPIL_COLOR = [0.1294, 0.149, 0.2275];
const HEART_COLOR = [0.9294, 0.3608, 0.502];
const BLUSH_COLOR = [0.9804, 0.549, 0.6196];
const BLUSH_ALPHA = 0.55;
const SAND_COLOR_DARK = [0.451, 0.4, 0.3216];
const SAND_COLOR_LIGHT = [0.7804, 0.702, 0.549];
const IDLE_STATE = {
    gazeX: 0, gazeY: 0, eyeOpen: 1, eyeStyle: 'normal', brows: 0, mouth: 'smile',
    blush: 0, footScuff: 0, sandHeart: 0, hop: 0, notes: 0, hearts: 0,
};

function clamp01(value) {
    return Math.min(1, Math.max(0, value));
}

function easeInOut(t) {
    return t * t * (3 - 2 * t);
}

function lerpState(from, to, amount) {
    const result = {};
    for (const key of Object.keys(to)) {
        if (typeof to[key] === 'number')
            result[key] = from[key] + (to[key] - from[key]) * amount;
        else
            result[key] = amount < 0.5 ? from[key] : to[key];
    }
    return result;
}

function poseTarget(mode, elapsedMs, animated, previousMode) {
    const state = {...IDLE_STATE};
    switch (mode) {
    case 'whistle':
        Object.assign(state, {gazeX: -0.25, gazeY: -1, mouth: 'whistle', notes: animated ? clamp01(elapsedMs / WHISTLE_MS) : 1});
        break;
    case 'glance':
        Object.assign(state, {gazeX: 1, gazeY: -0.2});
        break;
    case 'shy':
        Object.assign(state, {gazeX: -0.75, gazeY: 0.9, brows: 1, mouth: 'flat', blush: 1});
        state.footScuff = 0.5 - 0.5 * Math.cos(2 * Math.PI * SCUFF_COUNT * clamp01(elapsedMs / SHY_MS));
        state.sandHeart = clamp01(elapsedMs / SHY_MS);
        break;
    case 'puppy':
        Object.assign(state, {gazeX: 0.6, gazeY: -0.2, eyeStyle: 'puppy', brows: 1, blush: 1});
        break;
    case 'happy':
        Object.assign(state, {eyeStyle: 'happy', mouth: 'grin', blush: 1, hearts: animated ? clamp01(elapsedMs / HEARTS_RISE_MS) : 1});
        state.hop = animated && elapsedMs < HOP_MS ? Math.sin(Math.PI * elapsedMs / HOP_MS) : 0;
        break;
    default:
        if (animated && previousMode === 'shy')
            state.sandHeart = 1 - clamp01(elapsedMs / SAND_FADE_MS);
    }
    return state;
}

function setColor(cr, color, alpha = 1) {
    cr.setSourceRGBA(color[0], color[1], color[2], alpha);
}

function fillEllipse(cr, x, y, radiusX, radiusY) {
    cr.save();
    cr.translate(x, y);
    cr.scale(radiusX, radiusY);
    cr.arc(0, 0, 1, 0, 2 * Math.PI);
    cr.restore();
}

function heartPath(cr, centerX, centerY, size) {
    cr.save();
    cr.translate(centerX, centerY);
    cr.scale(size / 20, size / 20);
    cr.moveTo(0, 6);
    cr.curveTo(-14, -4, -8, -16, 0, -7);
    cr.curveTo(8, -16, 14, -4, 0, 6);
    cr.closePath();
    cr.restore();
}

function notePath(cr, x, y, size) {
    cr.save();
    cr.translate(x, y);
    cr.scale(size / 14, size / 14);
    cr.save();
    cr.rotate(-0.4);
    cr.scale(4, 3);
    cr.arc(0, 0, 1, 0, 2 * Math.PI);
    cr.restore();
    cr.fill();
    cr.setLineWidth(1.6);
    cr.moveTo(3.6, -1);
    cr.lineTo(3.6, -14);
    cr.curveTo(6, -11, 9, -10, 9, -6);
    cr.stroke();
    cr.restore();
}

function cloudPath(cr, y, squash) {
    cr.newPath();
    for (const [bumpX, bumpY, radius] of CLOUD_BUMPS) {
        cr.newSubPath();
        cr.arc(bumpX, y + bumpY * squash, radius, 0, 2 * Math.PI);
    }
    cr.newSubPath();
    cr.rectangle(-56, y + 4, 112, 28 * squash);
}

function drawLegs(cr, y, squash, state) {
    const legY = y + 30 * squash;
    cr.setLineCap(Cairo.LineCap.ROUND);
    cr.setLineWidth(4);
    setColor(cr, OUTLINE_COLOR);
    const legs = [[-16, -3 * state.hop], [16, 3 * state.hop + 14 * state.footScuff]];
    for (const [legX, spread] of legs) {
        const footX = legX + spread * 0.5;
        cr.moveTo(legX, legY);
        cr.lineTo(footX, legY + 16);
        cr.stroke();
        fillEllipse(cr, footX + 4, legY + 18, 7, 3.5);
        cr.fill();
    }
}

function drawGround(cr, groundY, state, isDark) {
    const sand = isDark ? SAND_COLOR_DARK : SAND_COLOR_LIGHT;
    setColor(cr, sand);
    cr.setLineWidth(1.5);
    cr.moveTo(-80, groundY);
    cr.lineTo(80, groundY);
    cr.stroke();
    if (state.hop > 0.01) {
        setColor(cr, sand, 0.5 * state.hop);
        fillEllipse(cr, 0, groundY, 40, 3);
        cr.fill();
    }
    if (state.sandHeart < 0.01)
        return;
    setColor(cr, sand, 0.9);
    cr.setLineWidth(1.3);
    heartPath(cr, 34, groundY + 11, 18);
    cr.setDash([SAND_HEART_LENGTH * state.sandHeart, 100], 0);
    cr.stroke();
    cr.setDash([], 0);
    setColor(cr, sand, 0.9 * clamp01(state.sandHeart * 2 - 0.5));
    for (const [dotX, dotY] of SAND_DOTS) {
        cr.arc(dotX, groundY + dotY, 1, 0, 2 * Math.PI);
        cr.fill();
    }
}

function drawBrow(cr, eyeX, eyeY, inner, lift, strength) {
    setColor(cr, PUPIL_COLOR, strength);
    cr.setLineWidth(1.8);
    cr.moveTo(eyeX - 6 * inner, eyeY - lift);
    cr.lineTo(eyeX + 5 * inner, eyeY - lift - 4);
    cr.stroke();
}

function drawEye(cr, eyeX, eyeY, inner, state) {
    const gazeX = state.gazeX * GAZE_RANGE_X;
    const gazeY = state.gazeY * GAZE_RANGE_Y;
    setColor(cr, PUPIL_COLOR);
    cr.setLineWidth(2.5);
    if (state.eyeStyle === 'happy') {
        cr.moveTo(eyeX - 6, eyeY + 2);
        cr.curveTo(eyeX - 3, eyeY - 4, eyeX + 3, eyeY - 4, eyeX + 6, eyeY + 2);
        cr.stroke();
        return;
    }
    if (state.eyeOpen < 0.2) {
        cr.moveTo(eyeX - 6, eyeY + 1);
        cr.curveTo(eyeX - 3, eyeY + 4, eyeX + 3, eyeY + 4, eyeX + 6, eyeY + 1);
        cr.stroke();
        return;
    }
    cr.save();
    const puppy = state.eyeStyle === 'puppy';
    const pupilRadius = puppy ? 6.6 : 4.2;
    const pupilX = eyeX + gazeX;
    const pupilY = eyeY + gazeY * state.eyeOpen + (puppy ? 1 : 0);
    fillEllipse(cr, eyeX, eyeY, puppy ? 8.5 : 7, (puppy ? 10 : 8.5) * state.eyeOpen);
    cr.setSourceRGB(1, 1, 1);
    cr.fillPreserve();
    setColor(cr, PUPIL_COLOR);
    cr.setLineWidth(1.2);
    cr.strokePreserve();
    cr.clip();
    fillEllipse(cr, pupilX, pupilY, pupilRadius, pupilRadius * state.eyeOpen);
    cr.fill();
    cr.setSourceRGB(1, 1, 1);
    const shine = pupilRadius / 4.2;
    fillEllipse(cr, pupilX + 0.36 * pupilRadius, pupilY - 0.38 * pupilRadius, 1.3 * shine, 1.3 * shine * state.eyeOpen);
    cr.fill();
    if (puppy) {
        fillEllipse(cr, pupilX - 2.4, pupilY + 2.6, 1.2, 1.2 * state.eyeOpen);
        cr.fill();
        cr.setSourceRGBA(0.6, 0.85, 1, 0.8);
        cr.setLineWidth(1.4);
        cr.arc(pupilX, pupilY + 0.5, 5.4, 0.25 * Math.PI, 0.75 * Math.PI);
        cr.stroke();
    }
    cr.restore();
}

function drawMouth(cr, mouth) {
    setColor(cr, PUPIL_COLOR);
    cr.setLineWidth(2);
    switch (mouth) {
    case 'whistle':
        fillEllipse(cr, 4, 14, 2.6, 3.2);
        cr.setLineWidth(1.8);
        cr.stroke();
        break;
    case 'flat':
        cr.moveTo(-3, 14);
        cr.lineTo(3, 13);
        cr.stroke();
        break;
    case 'grin':
        cr.arc(0, 12, 5, 0.15 * Math.PI, 0.85 * Math.PI);
        cr.stroke();
        break;
    default:
        cr.arc(0, 11, 3.5, 0.2 * Math.PI, 0.8 * Math.PI);
        cr.stroke();
    }
}

function drawFace(cr, y, state) {
    const eyeY = y;
    const eyes = [[-14, 1], [14, -1]];
    if (state.blush > 0.01) {
        setColor(cr, BLUSH_COLOR, BLUSH_ALPHA * state.blush);
        for (const [eyeX, inner] of eyes) {
            fillEllipse(cr, eyeX - 8 * inner, eyeY + 13, 8, 4.5);
            cr.fill();
        }
    }
    for (const [eyeX, inner] of eyes) {
        drawEye(cr, eyeX, eyeY, inner, state);
        if (state.brows > 0.02 && state.eyeStyle !== 'happy')
            drawBrow(cr, eyeX, eyeY, inner, state.eyeStyle === 'puppy' ? 13 : 11, state.brows);
    }
    cr.save();
    cr.translate(0, y);
    drawMouth(cr, state.mouth);
    cr.restore();
}

function drawRisingHearts(cr, hearts) {
    for (const [heartX, heartY, size, alpha] of RISING_HEARTS) {
        setColor(cr, HEART_COLOR, alpha * clamp01(hearts * 4));
        heartPath(cr, heartX, heartY + (1 - hearts) * 20, size);
        cr.fill();
    }
}

function drawNotes(cr, notes) {
    const first = clamp01(notes * 1.5);
    const second = clamp01(notes * 1.5 - 0.5);
    setColor(cr, OUTLINE_COLOR, first);
    notePath(cr, 62, -18 + (1 - first) * 12, 14);
    setColor(cr, OUTLINE_COLOR, 0.6 * second);
    notePath(cr, 80, -40 + (1 - second) * 12, 11);
}

function drawThanksText(cr, width, text, alpha, isDark) {
    const layout = PangoCairo.create_layout(cr);
    layout.set_font_description(Pango.FontDescription.from_string('Sans Italic 7'));
    layout.set_text(text, -1);
    const [textWidth] = layout.get_pixel_size();
    setColor(cr, isDark ? CLOUD_FILL_DARK : PUPIL_COLOR, alpha);
    cr.moveTo(width - textWidth - 2, 2);
    PangoCairo.show_layout(cr, layout);
}

export function drawMascot(cr, width, height, state, isDark) {
    const scale = Math.min(width / WIDGET_WIDTH, height / WIDGET_HEIGHT) * DRAWING_FIT;
    const groundY = 52;
    const cloudY = -14 * state.hop;
    const squash = 1 - 0.08 * state.hop;
    cr.save();
    cr.translate(width / 2, height / 2 - DRAWING_CENTER_Y * scale);
    cr.scale(scale, scale);
    drawGround(cr, groundY, state, isDark);
    drawLegs(cr, cloudY, squash, state);
    cloudPath(cr, cloudY, squash);
    setColor(cr, OUTLINE_COLOR);
    cr.setLineWidth(5);
    cr.strokePreserve();
    setColor(cr, isDark ? CLOUD_FILL_DARK : CLOUD_FILL_LIGHT);
    cr.fill();
    drawFace(cr, cloudY - 2, state);
    if (state.hearts > 0.01)
        drawRisingHearts(cr, state.hearts);
    if (state.notes > 0.01)
        drawNotes(cr, state.notes);
    cr.restore();
    if (state.hearts > 0.01)
        drawThanksText(cr, width, state.thanksText, clamp01(state.hearts * 2 - 0.5), isDark);
}

export const MascotArea = GObject.registerClass(class MascotArea extends Gtk.DrawingArea {
    constructor() {
        super({
            width_request: WIDGET_WIDTH,
            height_request: WIDGET_HEIGHT,
            can_focus: false,
            accessible_role: Gtk.AccessibleRole.PRESENTATION,
        });
        // Translators: short thank-you shown next to the cloud mascot after a click on a donation button.
        this._thanksText = _('Thank you!');
        this._state = {...IDLE_STATE};
        this._from = {...IDLE_STATE};
        this._mode = 'idle';
        this._previousMode = 'idle';
        this._modeStart = null;
        this._nextBlinkAt = 0;
        this._nextEpisodeAt = 0;
        this._happyUntil = 0;
        this._attention = false;
        this._celebrateRequested = false;
        this._tickId = null;
        this._styleId = null;
        this.set_draw_func((area, cr, width, height) => {
            const state = {...this._state, thanksText: this._thanksText};
            drawMascot(cr, width, height, state, Adw.StyleManager.get_default().dark);
        });
    }

    setAttention(active) {
        this._attention = active;
        if (this._tickId !== null)
            return;
        this._applyStaticPose(active ? 'puppy' : 'idle');
    }

    celebrate() {
        if (this._tickId !== null)
            this._celebrateRequested = this._mode !== 'happy';
        else
            this._applyStaticPose('happy');
    }

    vfunc_map() {
        super.vfunc_map();
        this._styleId = Adw.StyleManager.get_default().connect('notify::dark', () => this.queue_draw());
        this._modeStart = null;
        this._celebrateRequested = false;
        if (this._animationsEnabled())
            this._tickId = this.add_tick_callback((widget, clock) => this._tick(clock.get_frame_time() / 1000));
        else
            this._applyStaticPose(this._attention ? 'puppy' : 'idle');
    }

    vfunc_unmap() {
        if (this._tickId !== null) {
            this.remove_tick_callback(this._tickId);
            this._tickId = null;
        }
        Adw.StyleManager.get_default().disconnect(this._styleId);
        this._styleId = null;
        super.vfunc_unmap();
    }

    _animationsEnabled() {
        return Gtk.Settings.get_default().gtk_enable_animations;
    }

    _applyStaticPose(mode) {
        this._mode = mode;
        this._state = poseTarget(mode, 0, false, 'idle');
        this.queue_draw();
    }

    _setMode(mode, now) {
        this._from = {...this._state};
        this._previousMode = this._mode;
        this._mode = mode;
        this._modeStart = now;
        if (mode === 'idle') {
            this._nextEpisodeAt = now + EPISODE_INTERVAL_MS;
            this._nextBlinkAt = now + BLINK_MIN_MS + Math.random() * BLINK_SPREAD_MS;
        }
    }

    _beginTimeline(now) {
        this._state = poseTarget('idle', 0, true, 'idle');
        this._mode = 'idle';
        this._setMode(this._attention ? 'puppy' : 'idle', now);
    }

    _nextModeFromTimeline(now) {
        const elapsed = now - this._modeStart;
        if (this._mode === 'happy')
            return now >= this._happyUntil ? (this._attention ? 'puppy' : 'idle') : null;
        if (this._celebrateRequested)
            return 'happy';
        if (this._attention)
            return this._mode === 'puppy' ? null : 'puppy';
        switch (this._mode) {
        case 'puppy':
            return 'idle';
        case 'idle':
            return now >= this._nextEpisodeAt ? 'whistle' : null;
        case 'whistle':
            return elapsed >= WHISTLE_MS ? 'glance' : null;
        case 'glance':
            return elapsed >= GLANCE_MS ? 'shy' : null;
        default:
            return elapsed >= SHY_MS ? 'idle' : null;
        }
    }

    _tick(now) {
        if (this._modeStart === null)
            this._beginTimeline(now);
        const nextMode = this._nextModeFromTimeline(now);
        if (nextMode !== null) {
            this._setMode(nextMode, now);
            if (nextMode === 'happy') {
                this._celebrateRequested = false;
                this._happyUntil = now + HAPPY_MS;
            }
        }
        const target = poseTarget(this._mode, now - this._modeStart, true, this._previousMode);
        if (this._mode === 'idle' && now >= this._nextBlinkAt) {
            target.eyeOpen = 0;
            if (now >= this._nextBlinkAt + BLINK_MS)
                this._nextBlinkAt = now + BLINK_MIN_MS + Math.random() * BLINK_SPREAD_MS;
        }
        this._state = lerpState(this._from, target, easeInOut(clamp01((now - this._modeStart) / EASE_MS)));
        this.queue_draw();
        return GLib.SOURCE_CONTINUE;
    }
});
