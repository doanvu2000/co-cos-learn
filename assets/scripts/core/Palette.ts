import { Color } from 'cc';

const hex = (value: string) => new Color().fromHEX(value);

export const Palette = {
    ink: hex('#4a3282'),
    red: hex('#c3342b'),
    paper: hex('#fbf5e4'),
    cream: hex('#fffaf0'),
    brown: hex('#4b3327'),
    green: hex('#4e9a68'),
    cellLine: hex('#a8642f'),
    white: hex('#ffffff'),
    buttonText: hex('#fff7e6'),
    offText: hex('#5f4e3a'),
    offIcon: hex('#8c80a6'),
    lockPhoto: hex('#cdbfa3'),
    lockInk: hex('#6f5d47'),
    nextPhoto: hex('#8d8494'),
    donePhoto: hex('#e6d3a8'),
    warmGlow: hex('#c8781e'),
    flash: hex('#fff3dc'),
    camera: hex('#fff6e0'),
    blush: hex('#e89890'),
    dim: new Color(30, 16, 10, 150),
    shadow: new Color(40, 20, 10, 90),
};
