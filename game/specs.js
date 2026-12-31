// Bike specs. Gear totals and torque curves are approximations tuned to each bike's published power, torque and top speed.
// sus: wheel travel front and rear in metres, spring rate as bounces per second, damping, extra stiffness on fast hits, share of the travel used up by bike and rider at rest.
// colors: [name, main paint, second colour, graphic colour]
export const SPECS = {
  hunter: {
    name: 'Hunter 350', maker: 'Royal Enfield', cc: 349, power: '20.2 bhp', torqueText: '27 Nm', kg: 181, seat: .79, base: 1.37, fr: .3, rr: .312, fw: .11, rw: .14,
    gears: [19.6, 12, 8.75, 7, 5.6], idle: 1050, red: 6100, torque: [[800, 18], [2500, 25], [4000, 27], [5200, 26], [6100, 23], [6500, 10]], inertia: .05, cda: .6, lean: 42, dirt: .6, sus: { f: .13, r: .102, hz: 2.35, damp: .3, fast: .6, sag: .3 }, fuel: 13, kmpl: 36,
    cyl: 1, tone: .72, colors: [['Factory black', 0x1a1b1d, 0x0f1012, 0x8f918f], ['Rebel blue', 0x06308f, 0x101114, 0xf2efe6], ['Dapper ash', 0x767d7c, 0x1b1d20, 0xe2ddd0], ['Rebel red', 0x7a0004, 0x101114, 0xf2efe6]], blurb: 'Low, relaxed and torquey. Made for gallis.',
  },
  classic: {
    name: 'Classic 350', maker: 'Royal Enfield', cc: 349, power: '20.2 bhp', torqueText: '27 Nm', kg: 195, seat: .805, base: 1.39, fr: .335, rr: .324, fw: .1, rw: .125,
    gears: [20.2, 12.4, 9, 7.2, 5.8], idle: 900, red: 6100, torque: [[800, 19], [2300, 25.5], [4000, 27], [5200, 25.6], [6100, 22.6], [6500, 9]], inertia: .06, cda: .64, lean: 39, dirt: .6, sus: { f: .13, r: .09, hz: 2.05, damp: .27, fast: .55, sag: .3 }, fuel: 13, kmpl: 37,
    cyl: 1, tone: .64, colors: [['Halcyon grey', 0x63686b, 0x111214, 0xc98a34, { seat: 0x5e3a20, fork: 'black', alloy: true, tank: 'panel' }], ['Chrome red', 0xa3070b, 0x111214, 0xe3c987, { seat: 0x59341f, engine: 'alu', pipe: 'chrome', fork: 'black', alloy: true, tank: 'chrome' }], ['Stealth blue', 0x10131f, 0x111214, 0xd9c07a, { matt: true, tank: 'enamel' }], ['Halcyon green', 0x173a2c, 0x111214, 0xd9c07a, { seat: 0x4a2c1b, engine: 'alu', pipe: 'chrome', tank: 'gold' }], ['Signals desert sand', 0xa58c62, 0x111214, 0x2c2a24, { fork: 'black', tank: 'panel' }]], blurb: 'Slow, heavy thump and an easy seat. Made for long days on the highway.',
  },
  xpulse: {
    name: 'Xpulse 200 4V', maker: 'Hero', cc: 199.6, power: '18.9 bhp', torqueText: '17.35 Nm', kg: 158, seat: .825, base: 1.41, fr: .347, rr: .325, fw: .09, rw: .12,
    gears: [35.5, 21.6, 15.2, 11.7, 9.35], idle: 1400, red: 9000, torque: [[1000, 9], [3500, 14.5], [6500, 17.35], [8500, 15.9], [9300, 12], [9700, 4]], inertia: .012, cda: .6, lean: 40, dirt: .95, sus: { f: .19, r: .17, hz: 1.65, damp: .34, fast: .42, sag: .32 }, fuel: 13, kmpl: 40,
    cyl: 1, tone: 1.12, colors: [['Matte nexus blue', 0x123f68, 0x15171a, 0xf0efe9], ['Black sports red', 0x6e0004, 0x131416, 0xf0efe9], ['Techno blue white', 0xe9e8e2, 0x0c49a8, 0xd8232e]], blurb: 'Light and tall with long suspension. Happiest off the tarmac.',
  },
  himalayan: {
    name: 'Himalayan 450', maker: 'Royal Enfield', cc: 452, power: '39.5 bhp', torqueText: '40 Nm', kg: 196, seat: .825, base: 1.51, fr: .347, rr: .328, fw: .09, rw: .14,
    gears: [30.9, 18.4, 13.1, 10.2, 8.4, 7.0], idle: 1300, red: 8500, torque: [[1000, 24], [3000, 36], [5500, 40], [8000, 35], [8600, 28], [9000, 8]], inertia: .025, cda: .64, lean: 42, dirt: .9, sus: { f: .2, r: .2, hz: 1.85, damp: .44, fast: .2, sag: .3 }, fuel: 17, kmpl: 29,
    cyl: 1, tone: .95, colors: [['Kaza brown', 0x6b543a, 0x1b1a19, 0xd9c7a4], ['Hanle black', 0x111214, 0x18191b, 0xc79a35, { gold: true }], ['Kamet white', 0xdedcd4, 0x202225, 0x4d5b63]], blurb: 'Strong pull for the climb to Nagdhunga and the highway after it.',
  },
  duke: {
    name: 'Duke 250', maker: 'KTM', cc: 249, power: '30.6 bhp', torqueText: '25 Nm', kg: 163, seat: .8, base: 1.357, fr: .298, rr: .31, fw: .11, rw: .15,
    gears: [26.5, 17.6, 12.9, 10.2, 8.5, 7.2], idle: 1500, red: 10000, torque: [[1000, 11], [3500, 20], [7250, 25], [9250, 23.6], [10000, 19], [10500, 6]], inertia: .013, cda: .56, lean: 48, dirt: .5, sus: { f: .15, r: .15, hz: 2.4, damp: .42, fast: .5, sag: .28 }, fuel: 15, kmpl: 32,
    cyl: 1, tone: 1.05, colors: [['Electronic orange', 0xe04a05, 0x14161a, 0xf4f4f2, { wheel: 0xe04a05, frame: 0xe04a05, accent: 0xf4f4f2 }], ['Ceramic white', 0xdfe1e0, 0x14161a, 0xe04a05, { wheel: 0xe04a05, frame: 0xe04a05, accent: 0xe04a05 }], ['Atlantic blue', 0x123055, 0x14161a, 0xf0611a, { wheel: 0x1c1e21, frame: 0xe04a05, accent: 0xf0611a }]], blurb: 'Sharp, light and quick to rev. Loves tight corners.',
  },
  gt: {
    name: 'Continental GT 650', maker: 'Royal Enfield', cc: 648, power: '47 bhp', torqueText: '52 Nm', kg: 211, seat: .804, base: 1.398, fr: .318, rr: .32, fw: .1, rw: .13,
    gears: [17.4, 11.6, 8.8, 7.1, 6, 5.1], idle: 1200, red: 7250, torque: [[800, 32], [2500, 43], [4000, 49], [5150, 52], [6500, 50], [7250, 46], [7600, 12]], inertia: .05, cda: .5, lean: 46, dirt: .45, sus: { f: .11, r: .088, hz: 2.5, damp: .36, fast: .55, sag: .28 }, fuel: 12.5, kmpl: 25,
    cyl: 2, tone: .86, colors: [['Rocker red', 0x8a0508, 0x121315, 0xe8d9a8, { engine: 'alu', pipe: 'chrome' }], ['Racing green', 0x0a2f1d, 0x121315, 0xd9c07a, { engine: 'alu', pipe: 'chrome', band: 0xe8dcbf }], ['Slipstream blue', 0x1b3f63, 0x121315, 0xe9e6dc, { alloy: true }], ['Polished chrome', 0xdfe3e6, 0x121315, 0x8a0508, { engine: 'alu', pipe: 'chrome', mirror: true }]], blurb: 'Cafe racer twin. Low bars, big pull, best on open highway.',
  },
};
