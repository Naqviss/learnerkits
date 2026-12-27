import { bank, table } from "./make";

// Rounded reference values from NASA's planetary fact sheets.
const planets = [
  // name, million km from the Sun, diameter km, orbit in Earth days, surface gravity m/s², type
  ["Mercury", 58, 4879, 88, 3.7, "rocky planet"], ["Venus", 108, 12104, 225, 8.9, "rocky planet"],
  ["Earth", 150, 12756, 365, 9.8, "rocky planet"], ["Mars", 228, 6792, 687, 3.7, "rocky planet"],
  ["Jupiter", 778, 142984, 4331, 23.1, "gas giant"], ["Saturn", 1432, 120536, 10747, 9.0, "gas giant"],
  ["Uranus", 2867, 51118, 30589, 8.7, "ice giant"], ["Neptune", 4515, 49528, 59800, 11.0, "ice giant"],
] as const;

export function space() {
  const { list, ask, num, pairs } = bank();
  const names = planets.map((p) => p[0] as string);
  const order = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"];
  planets.forEach(([name, au, , year, , type], i) => {
    ask(1, `Which planet is ${order[i]} from the Sun?`, name, names);
    ask(1, `What kind of planet is ${name}?`, type, ["rocky planet", "gas giant", "ice giant", "dwarf planet"]);
    ask(2, `Roughly how long does ${name} take to orbit the Sun?`, `${year} Earth days`, planets.map((p) => `${p[3]} Earth days`));
    ask(2, `About how far is ${name} from the Sun on average?`, `${au} million km`, planets.map((p) => `${p[1]} million km`));
    num(3, `Light travels 0.3 million km each second. About how long does sunlight take to reach ${name}?`, Math.round(au / 0.3), "seconds", "time = distance ÷ speed.");
  });
  for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) {
    const a = planets[i], b = planets[j];
    ask(1, `Which is farther from the Sun: ${a[0]} or ${b[0]}?`, b[0], [a[0]]);
    ask(2, `Which is larger in diameter: ${b[0]} or ${a[0]}?`, a[2] > b[2] ? a[0] : b[0], [a[2] > b[2] ? b[0] : a[0]]);
    ask(1, `Which has the longer year: ${a[0]} or ${b[0]}?`, b[0], [a[0]], "Planets farther from the Sun take longer to orbit.");
    if (a[4] !== b[4]) ask(3, `Where is surface gravity stronger: on ${a[0]} or on ${b[0]}?`, a[4] > b[4] ? a[0] : b[0], [a[4] > b[4] ? b[0] : a[0]]);
  }
  for (const [name, , , , g] of planets) for (const m of [10, 20, 30, 40, 50, 60, 70, 80, 100]) num(2, `A ${m} kg explorer is on ${name} (g = ${g} m/s²). What is their weight?`, m * g, "N", "weight = mass × g.");
  for (const speed of [5, 8, 10, 12, 20, 25, 40]) for (const t of [10, 30, 60, 100, 200, 500]) num(2, `A probe cruises at ${speed} km/s. How far does it travel in ${t} s?`, speed * t, "km", "distance = speed × time.");
  const facts = table("The star at the centre of our solar system|The Sun;Earth's natural satellite|The Moon;The galaxy that contains our solar system|The Milky Way;The first human to walk on the Moon|Neil Armstrong;The first human in space|Yuri Gagarin;The first woman in space|Valentina Tereshkova;The first artificial satellite|Sputnik 1;The largest moon of Saturn|Titan;The largest moon of Jupiter|Ganymede;The planet known as the Red Planet|Mars;The force that keeps planets in orbit|Gravity;The process that powers the Sun|Nuclear fusion;A rock that reaches the ground from space|Meteorite;The year of the Apollo 11 Moon landing|1969;The belt of rocks between Mars and Jupiter|The asteroid belt");
  pairs(1, facts, (d) => `Name it: ${d.toLowerCase()}.`);
  const phases = ["New Moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full Moon", "Waning gibbous", "Last quarter", "Waning crescent"];
  phases.forEach((p, i) => { ask(2, `Which Moon phase comes right after ${p}?`, phases[(i + 1) % 8], phases); ask(2, `Which Moon phase comes right before ${p}?`, phases[(i + 7) % 8], phases); });
  for (const [name, , , year, g] of planets) {
    for (const age of [10, 11, 12, 13, 14, 15, 16, 18]) if (name !== "Earth") num(3, `You are ${age} Earth years old. About how old are you in ${name} years? (1 ${name} year = ${year} Earth days)`, (age * 365) / year, "years", "age = Earth days lived ÷ length of the planet's year.");
    for (const m of [25, 35, 45, 55, 65]) ask(2, `A ${m} kg astronaut travels from Earth to ${name}. What is their mass there?`, `${m} kg`, [`${Math.round(m * g)} kg`, `${Math.round((m * g) / 9.8) + 1} kg`, `${m * 2} kg`, "0 kg"], "Mass stays the same everywhere; only weight changes.");
    for (const h of [0.2, 0.3, 0.4, 0.5, 0.6]) if (name !== "Earth") num(3, `You can jump ${h} m high on Earth. With the same take-off speed, about how high on ${name} (g = ${g} m/s², Earth 9.8)? Ignore air.`, (h * 9.8) / g, "m", "Jump height is inversely proportional to g.");
    for (const n of [2, 3, 5]) num(1, `How many Earth days do ${n} orbits of ${name} take, at ${year} days each?`, n * year, "days");
  }
  for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) num(2, `${planets[i][0]} orbits ${planets[i][1]} million km from the Sun and ${planets[j][0]} ${planets[j][1]} million km. What is the gap between their orbits?`, planets[j][1] - planets[i][1], "million km");
  for (const km of [1200, 3600, 7200, 18000, 36000, 72000]) for (const speed of [4, 6, 9, 12]) num(2, `A spacecraft must cover ${km} km at a steady ${speed} km/s. How long does it take?`, km / speed, "s", "time = distance ÷ speed.");
  for (const days of [3, 5, 8, 14, 30, 90, 180]) num(1, `A space mission lasts ${days} days. How many hours is that?`, days * 24, "hours");
  return list;
}
