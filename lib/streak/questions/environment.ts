import { bank, table } from "./make";

export function environment() {
  const { list, ask, num, pairs } = bank();
  const sources = { Renewable: "solar,wind,hydroelectric,geothermal,tidal,wave,biomass", "Non-renewable": "coal,oil,natural gas,uranium" };
  for (const [kind, names] of Object.entries(sources)) for (const name of names.split(",")) ask(1, `Is ${name} a renewable or non-renewable energy resource?`, kind, ["Renewable", "Non-renewable"]);
  const bins = table("Newspaper|Paper recycling;Cardboard box|Paper recycling;Glass jar|Glass recycling;Glass bottle|Glass recycling;Aluminium can|Metal recycling;Steel tin|Metal recycling;Banana peel|Compost;Apple core|Compost;Grass cuttings|Compost;Used battery|Hazardous waste;Old paint|Hazardous waste;Broken phone|Electronic waste;Old laptop|Electronic waste");
  pairs(1, bins, (item) => `Where should a ${item.toLowerCase()} usually go?`);
  const ideas = table("The variety of living things in an area|Biodiversity;Gases that trap heat in the atmosphere|Greenhouse gases;Cutting down forests on a large scale|Deforestation;Rain made acidic by sulfur and nitrogen oxides|Acid rain;Algae blooming after fertiliser runs into water|Eutrophication;A species no longer existing anywhere|Extinction;A species found in only one region|Endemic species;Meeting today's needs without harming future generations|Sustainability;The total greenhouse gas caused by an activity|Carbon footprint;Turning used materials into new products|Recycling;Fertile land turning into desert|Desertification;A toxin becoming more concentrated up a food chain|Biomagnification;The layer that absorbs much ultraviolet light|Ozone layer;The natural home of a species|Habitat;A community of organisms and their surroundings|Ecosystem");
  pairs(1, ideas, (d) => `${d} is called…`, (name) => `What does “${name.toLowerCase()}” mean?`);
  for (const [device, watts] of [["LED bulb", 10], ["laptop", 50], ["television", 100], ["fridge", 150], ["desktop computer", 200], ["microwave", 1000], ["heater", 2000], ["kettle", 2500], ["electric shower", 8000]] as const)
    for (const hours of [2, 4, 5, 10, 20, 50]) num(2, `A ${watts} W ${device} runs for ${hours} hours. How much energy does it use?`, (watts * hours) / 1000, "kWh", "kWh = watts × hours ÷ 1000.");
  for (const rate of [6, 8, 9, 12, 15]) for (const min of [2, 4, 5, 8, 10, 15]) num(1, `A shower uses ${rate} litres a minute. How much water does a ${min}-minute shower use?`, rate * min, "litres");
  for (const km of [5, 10, 20, 40, 50, 100, 200]) for (const g of [40, 100, 170, 250]) num(2, `A trip emits ${g} g of CO₂ per km. How much is emitted over ${km} km?`, (g * km) / 1000, "kg", "grams per km × km, then ÷ 1000.");
  for (const waste of [200, 400, 500, 800, 1200]) for (const pct of [10, 20, 25, 40, 50, 75]) num(2, `A school makes ${waste} kg of waste and recycles ${pct}%. How much is recycled?`, (waste * pct) / 100, "kg");
  for (const pop of [200, 500, 1000, 4000]) for (const [births, deaths] of [[30, 10], [50, 20], [12, 18], [80, 35], [15, 40]]) num(3, `A population of ${pop} has ${births} births and ${deaths} deaths in a year. What is its new size?`, pop + births - deaths);
  for (const area of [20, 50, 100, 150]) for (const rain of [5, 10, 20, 40, 60]) num(3, `A ${area} m² roof catches ${rain} mm of rain. At 1 litre per m² per mm, how much water is that?`, area * rain, "litres");
  for (const kwh of [4, 8, 10, 25, 50, 120, 200, 350]) for (const price of [10, 15, 20, 25, 30]) num(1, `Electricity costs ${price} cents per kWh. What do ${kwh} kWh cost?`, (kwh * price) / 100, "dollars");
  for (const old of [40, 60, 75, 100]) for (const led of [6, 9, 12]) for (const h of [100, 500, 1000]) num(3, `Swapping a ${old} W bulb for a ${led} W LED: how much energy is saved over ${h} hours of use?`, ((old - led) * h) / 1000, "kWh", "saving = difference in watts × hours ÷ 1000.");
  for (const panels of [4, 6, 8, 10, 12, 20]) for (const w of [300, 350, 400]) for (const h of [3, 4, 5]) num(2, `${panels} solar panels each give ${w} W for ${h} hours. How much energy do they produce?`, (panels * w * h) / 1000, "kWh");
  for (const drops of [10, 30, 60, 90, 120]) for (const days of [7, 30, 90, 365]) num(3, `A tap drips ${drops} drops a minute. At 20 drops per mL, how many litres are lost in ${days} days?`, (drops * 60 * 24 * days) / 20000, "litres");
  for (const before of [200, 400, 500, 800, 1000]) for (const cut of [5, 10, 20, 25, 30, 40]) num(2, `A home used ${before} kWh and cut its use by ${cut}%. How much does it use now?`, (before * (100 - cut)) / 100, "kWh");
  for (const t of [2, 3, 5, 8, 10, 12, 15, 20]) for (const each of [17, 21, 25]) num(2, `One tree absorbs about ${each} kg of CO₂ a year in this model. How much do ${t * 10} trees absorb?`, t * 10 * each, "kg");
  for (const people of [3, 4, 5, 25, 30]) for (const kg of [0.5, 1.2, 2]) for (const days of [7, 30]) num(2, `${people} people each throw away ${kg} kg of waste a day. How much do they make in ${days} days?`, people * kg * days, "kg");
  for (const cans of [20, 50, 100, 200, 500, 1000]) for (const g of [13, 15]) num(2, `An aluminium can has a mass of ${g} g. What mass of aluminium is in ${cans} cans?`, (cans * g) / 1000, "kg");
  for (const km of [5, 8, 10, 15, 20, 30, 40]) for (const [car, bus] of [[170, 100], [180, 80], [200, 90], [150, 70]]) num(3, `A car emits ${car} g of CO₂ per passenger-km and a bus ${bus} g. How much CO₂ is saved by taking the bus for ${km} km?`, (car - bus) * km, "g", "saving = difference per km × km.");
  return list;
}
