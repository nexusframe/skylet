// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import PangoCairo from 'gi://PangoCairo';

export const TEMPERATURE_COLOR = [1, 0.745, 0.435];
export const GREY_COLOR = [0.604, 0.604, 0.635];
export const RAIN_COLOR = [0.384, 0.627, 0.918];
export const SNOW_COLOR = [1, 1, 1];
export const FREEZING_COLOR = [0.753, 0.38, 0.796];
export const PRECIPITATION_COLORS = {rain: RAIN_COLOR, snow: SNOW_COLOR, freezing: FREEZING_COLOR};
export const FOG_ALPHA = 0.2;

const GRID_ALPHA = 0.25;
const GRID_LABEL_ALPHA = 0.7;
const GRID_DASH = [1, 3];

export function foregroundRgb(themeNode) {
    const color = themeNode.get_foreground_color();
    return [color.red / 255, color.green / 255, color.blue / 255];
}

export function createLabelLayout(cr, themeNode) {
    const layout = PangoCairo.create_layout(cr);
    layout.set_font_description(themeNode.get_font());
    return layout;
}

export function measureText(layout, text) {
    layout.set_text(text, -1);
    const {width, height} = layout.get_pixel_extents()[1];
    return {width, height};
}

export function drawGridLabels(cr, layout, marks, x, rgb, alignLeft = false) {
    cr.setSourceRGBA(...rgb, GRID_LABEL_ALPHA);
    for (const mark of marks) {
        const size = measureText(layout, mark.text);
        cr.moveTo(alignLeft ? x : x - size.width, mark.y - size.height / 2);
        PangoCairo.show_layout(cr, layout);
    }
}

export function drawGridLines(cr, marks, left, right, rgb) {
    cr.setSourceRGBA(...rgb, GRID_ALPHA);
    cr.setLineWidth(1);
    cr.setDash(GRID_DASH, 0);
    for (const mark of marks) {
        const lineY = Math.round(mark.y) + 0.5;
        cr.moveTo(left, lineY);
        cr.lineTo(right, lineY);
    }
    cr.stroke();
    cr.setDash([], 0);
}

export function traceLine(cr, values, positionX, positionY) {
    let drawing = false;
    for (const [index, value] of values.entries()) {
        if (!Number.isFinite(value)) {
            drawing = false;
            continue;
        }
        if (drawing)
            cr.lineTo(positionX(index), positionY(value));
        else
            cr.moveTo(positionX(index), positionY(value));
        drawing = true;
    }
}

export function fillArea(cr, values, positionX, positionY, baseY) {
    let runStart = null;
    for (let index = 0; index <= values.length; index++) {
        const finite = index < values.length && Number.isFinite(values[index]);
        if (finite && runStart === null)
            runStart = index;
        if (finite || runStart === null)
            continue;
        cr.moveTo(positionX(runStart), baseY);
        for (let run = runStart; run < index; run++)
            cr.lineTo(positionX(run), positionY(values[run]));
        cr.lineTo(positionX(index - 1), baseY);
        cr.closePath();
        cr.fill();
        runStart = null;
    }
}

export function shadeHours(cr, flags, positionX, slot, top, bottom) {
    for (const [index, flag] of flags.entries()) {
        if (flag)
            cr.rectangle(positionX(index) - slot / 2, top, slot, bottom - top);
    }
    cr.fill();
}

export function drawVerticalLines(cr, flags, positionX, top, bottom) {
    cr.setLineWidth(1);
    cr.setDash(GRID_DASH, 0);
    for (const [index, flag] of flags.entries()) {
        if (!flag)
            continue;
        const lineX = Math.round(positionX(index)) + 0.5;
        cr.moveTo(lineX, top);
        cr.lineTo(lineX, bottom);
    }
    cr.stroke();
    cr.setDash([], 0);
}
