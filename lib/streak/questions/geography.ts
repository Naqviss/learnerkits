import { bank, table } from "./make";

// Countries whose capital or continent is disputed, shared or being moved are left out on purpose.
const countries: Record<string, string> = {
  Europe: "Albania|Tirana;Austria|Vienna;Belarus|Minsk;Belgium|Brussels;Bosnia and Herzegovina|Sarajevo;Bulgaria|Sofia;Croatia|Zagreb;Czechia|Prague;Denmark|Copenhagen;Estonia|Tallinn;Finland|Helsinki;France|Paris;Germany|Berlin;Greece|Athens;Hungary|Budapest;Iceland|Reykjavik;Ireland|Dublin;Italy|Rome;Latvia|Riga;Lithuania|Vilnius;Luxembourg|Luxembourg City;Malta|Valletta;Moldova|Chișinău;Montenegro|Podgorica;North Macedonia|Skopje;Norway|Oslo;Poland|Warsaw;Portugal|Lisbon;Romania|Bucharest;Serbia|Belgrade;Slovakia|Bratislava;Slovenia|Ljubljana;Spain|Madrid;Sweden|Stockholm;Switzerland|Bern;Ukraine|Kyiv;United Kingdom|London",
  Asia: "Afghanistan|Kabul;Bangladesh|Dhaka;Bhutan|Thimphu;Cambodia|Phnom Penh;China|Beijing;India|New Delhi;Iran|Tehran;Iraq|Baghdad;Japan|Tokyo;Jordan|Amman;Kuwait|Kuwait City;Kyrgyzstan|Bishkek;Laos|Vientiane;Lebanon|Beirut;Maldives|Malé;Mongolia|Ulaanbaatar;Nepal|Kathmandu;North Korea|Pyongyang;Oman|Muscat;Pakistan|Islamabad;Philippines|Manila;Qatar|Doha;Saudi Arabia|Riyadh;South Korea|Seoul;Syria|Damascus;Tajikistan|Dushanbe;Thailand|Bangkok;Turkmenistan|Ashgabat;United Arab Emirates|Abu Dhabi;Uzbekistan|Tashkent;Vietnam|Hanoi;Yemen|Sanaa",
  Africa: "Algeria|Algiers;Angola|Luanda;Botswana|Gaborone;Burkina Faso|Ouagadougou;Cameroon|Yaoundé;Chad|N'Djamena;DR Congo|Kinshasa;Djibouti|Djibouti City;Egypt|Cairo;Eritrea|Asmara;Ethiopia|Addis Ababa;Gabon|Libreville;Gambia|Banjul;Ghana|Accra;Guinea|Conakry;Kenya|Nairobi;Lesotho|Maseru;Liberia|Monrovia;Libya|Tripoli;Madagascar|Antananarivo;Malawi|Lilongwe;Mali|Bamako;Mauritania|Nouakchott;Mauritius|Port Louis;Morocco|Rabat;Mozambique|Maputo;Namibia|Windhoek;Niger|Niamey;Nigeria|Abuja;Rwanda|Kigali;Senegal|Dakar;Sierra Leone|Freetown;Somalia|Mogadishu;Sudan|Khartoum;Togo|Lomé;Tunisia|Tunis;Uganda|Kampala;Zambia|Lusaka;Zimbabwe|Harare",
  "North America": "Bahamas|Nassau;Barbados|Bridgetown;Belize|Belmopan;Canada|Ottawa;Costa Rica|San José;Cuba|Havana;Dominican Republic|Santo Domingo;El Salvador|San Salvador;Guatemala|Guatemala City;Haiti|Port-au-Prince;Honduras|Tegucigalpa;Jamaica|Kingston;Mexico|Mexico City;Nicaragua|Managua;Panama|Panama City;United States|Washington, D.C.",
  "South America": "Argentina|Buenos Aires;Brazil|Brasília;Chile|Santiago;Colombia|Bogotá;Ecuador|Quito;Guyana|Georgetown;Paraguay|Asunción;Peru|Lima;Suriname|Paramaribo;Uruguay|Montevideo;Venezuela|Caracas",
  Oceania: "Australia|Canberra;Fiji|Suva;New Zealand|Wellington;Papua New Guinea|Port Moresby;Samoa|Apia;Tonga|Nukuʻalofa;Vanuatu|Port Vila;Solomon Islands|Honiara",
};

export function geography() {
  const { list, ask, pairs } = bank();
  const all = Object.values(countries).flatMap(table);
  for (const [continent, rows] of Object.entries(countries)) {
    const level = continent === "Europe" || continent === "North America" ? 1 : continent === "Asia" || continent === "South America" ? 2 : 3;
    for (const [country, capital] of table(rows)) {
      // Wrong options come from the same continent, so the answer is not given away.
      const near = table(rows).length > 3 ? table(rows) : all;
      ask(level, `What is the capital of ${country}?`, capital, near.map((r) => r[1]));
      ask(level, `${capital} is the capital of which country?`, country, near.map((r) => r[0]));
      ask(1, `On which continent is ${country}?`, continent, Object.keys(countries));
    }
  }
  const ideas = table("Molten rock below Earth's surface|Magma;Molten rock that has reached the surface|Lava;The line at 0° latitude|Equator;The line at 0° longitude|Prime Meridian;Where a river meets the sea and drops sediment in a fan|Delta;A bend in a river|Meander;Wearing away of rock and soil by water, wind or ice|Erosion;The largest ocean|Pacific Ocean;Lines joining places of equal height on a map|Contour lines;The point on the surface above an earthquake's focus|Epicentre;A giant wave usually caused by an undersea earthquake|Tsunami;The layer of Earth below the crust|Mantle;Long-term average weather of a place|Climate;A movement of people from countryside to towns|Urbanisation");
  pairs(1, ideas, (d) => `${d}: what is it?`);
  for (const [continent, rows] of Object.entries(countries)) for (const [, capital] of table(rows)) ask(2, `Which continent is the city of ${capital} in?`, continent, Object.keys(countries));
  return list;
}
