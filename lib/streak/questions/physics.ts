import { bank, table } from "./make";

export function physics() {
  const { list, ask, num, pairs } = bank();
  const units = table("force|newton;energy|joule;power|watt;pressure|pascal;frequency|hertz;electric charge|coulomb;potential difference|volt;resistance|ohm;electric current|ampere;mass|kilogram;temperature|kelvin;time|second;length|metre;capacitance|farad;magnetic flux density|tesla");
  pairs(1, units, (q) => `What is the SI unit of ${q}?`, (u) => `The ${u} is the SI unit of which quantity?`);
  const vector = ["velocity", "force", "acceleration", "momentum", "displacement", "weight"], scalar = ["speed", "mass", "energy", "temperature", "time", "distance", "power"];
  for (const v of vector) for (const s of scalar.slice(0, 3)) ask(2, `Which is a vector quantity: ${v} or ${s}?`, v, [s], `${v} has a direction; ${s} does not.`);
  const fives = [2, 3, 4, 5, 6, 8, 10, 12];
  for (const a of fives) for (const b of [3, 5, 7, 9, 11, 20]) {
    num(1, `A car travels ${a * b * 10} m in ${b * 2} s. What is its average speed?`, (a * b * 10) / (b * 2), "m/s", "speed = distance ÷ time.");
    num(1, `What force gives a ${a} kg object an acceleration of ${b} m/s²?`, a * b, "N", "F = m × a.");
    num(2, `A current of ${a} A flows through a ${b} Ω resistor. What is the voltage across it?`, a * b, "V", "V = I × R.");
    num(2, `What is the momentum of a ${a} kg ball moving at ${b} m/s?`, a * b, "kg·m/s", "p = m × v.");
    num(3, `What is the kinetic energy of a ${a} kg object moving at ${b} m/s?`, 0.5 * a * b * b, "J", "KE = ½mv².");
    num(2, `How much work is done by a ${a * 5} N force moving an object ${b} m in its direction?`, a * 5 * b, "J", "W = F × d.");
    num(2, `A wave has frequency ${a} Hz and wavelength ${b} m. What is its speed?`, a * b, "m/s", "v = f × λ.");
    num(3, `A device uses ${a * b * 20} J in ${b} s. What is its power?`, a * 20, "W", "P = E ÷ t.");
  }
  for (const m of [1, 2, 4, 5, 8, 10, 20, 50]) num(1, `What is the weight of a ${m} kg mass where g = 9.8 N/kg?`, m * 9.8, "N", "W = m × g.");
  for (const a of [2, 3, 4, 5, 6, 8]) for (const b of [2, 4, 5, 10, 20]) {
    num(2, `A block has a mass of ${a * b * 100} g and a volume of ${b * 10} cm³. What is its density?`, (a * 100) / 10, "g/cm³", "density = mass ÷ volume.");
    num(2, `A force of ${a * b * 10} N presses on an area of ${b} m². What is the pressure?`, a * 10, "Pa", "p = F ÷ A.");
    num(2, `A bike speeds up from ${b} m/s to ${b + a * 4} m/s in 4 s. What is its acceleration?`, a, "m/s²", "a = change in velocity ÷ time.");
    num(3, `A ${a} kg bag is lifted ${b} m (g = 9.8 N/kg). How much gravitational potential energy does it gain?`, a * 9.8 * b, "J", "GPE = mgh.");
    num(2, `A current of ${a} A flows for ${b * 10} s. How much charge passes?`, a * b * 10, "C", "Q = I × t.");
  }
  return list;
}
