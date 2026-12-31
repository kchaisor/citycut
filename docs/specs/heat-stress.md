# Feature: Heat stress

## What it does

Colours the open ground in the cut by how hot it feels to a person standing outside on a hot summer afternoon, using the UTCI "feels like" temperature and its heat stress bands. It joins up what the app already knows: where the sun and shadows fall (Solar Study), how the wind moves through the streets (Wind Rose), how much sky each spot sees (Sky angle), and where the trees are. It helps decide where shade, trees, seats and entries should go, and shows how much a new building's shadow cools or heats the street. Indicative only, not a microclimate (ENVI-met) study.

## What it looks like

Screens this touches:

- **Analysis bar and right-hand column:** a **Heat** button opens a Heat stress card, in the same style and accordion as the other analysis cards.
- **Drawing site plan:** the heat map on the ground and the picked spot, shown only while the card is open.
- **3D model:** not touched in this version. The card says "Open Drawing to see the heat map".

How it's measured, for each 2 m cell of open ground (points inside buildings are skipped; water is not painted):

1. **Weather for the hour.** From the same nearest TMYx weather station the Wind Rose already uses (climate.onebuilding.org), the app takes air temperature, humidity, wind, and direct and diffuse sunlight for the chosen day and hour. Two days are baked per station: **Hot day**, the hottest day of the station's typical year, and **Summer day**, the December to February day whose top temperature is closest to the summer median. Air temperature and humidity are the same across the cut.
2. **Sun or shade.** The same building shadow test as Direct Sun Hours, plus tree crowns from the app's tree layer (City of Melbourne crown sizes where we have them, OpenStreetMap points elsewhere). A tree crown lets through about 15% of direct sun.
3. **Sky seen.** The share of sky each cell sees (sky view factor), from the same wall and ray index as Sky angle, with tree crowns counted as partly blocking. Less sky means less diffuse sun but more heat from warm walls.
4. **Radiant heat (mean radiant temperature).** Direct sun on the body (if the cell is in sun) plus diffuse sun times sky seen, through the ASHRAE 55 SolarCal method, plus longwave heat from sky, ground and walls weighted by sky seen.
5. **Wind at the spot.** The station wind for that hour, times the local speed ratio from the Wind Rose plan field for that hour's wind direction, kept within UTCI's valid range (0.5 to 17 m/s at 10 m).
6. **UTCI.** The standard UTCI calculation (Bröde et al. 2012) from air temperature, radiant temperature, wind and humidity, using the MIT-licensed jsthermalcomfort library (from the Berkeley CBE group).

Card, top to bottom:

1. **Day pills:** Hot day (default) and Summer day, each with its date and top temperature from the station ("Hot day · 24 Jan · 39 °C").
2. **Time slider:** 9am to 7pm in hour steps, default 3pm. A play button steps through the afternoon. Moving it recolours within a few seconds.
3. **Big number:** the share of open ground in strong heat stress or worse at that hour ("62% of open ground at 32 °C UTCI or more at 3pm"), and a second line for shade: "Shaded at 3pm: 28% of open ground".
4. **Legend:** the UTCI heat bands with the share of ground in each: no heat stress (under 26), moderate (26 to 32), strong (32 to 38), very strong (38 to 46), extreme (46 and over). The weather for the hour sits under it in one line: air 38 °C, humidity 22%, wind 4 m/s from NW, sun 820 W/m².
5. **Pick a spot** button. Click the plan and the card shows that spot's UTCI, its band, radiant temperature, wind, and whether it is in building shade, tree shade or sun. The plan marks the spot with a dot.
6. **Tree canopy line:** the share of open ground under tree crowns, with City of Melbourne's 40% by 2040 canopy target "for reference" (it is a municipality-wide target, not a site rule).
7. **Sources:** "UTCI after Bröde et al. (2012); SolarCal (ASHRAE 55). Weather: climate.onebuilding.org TMYx, <station>. Indicative only."

Plan overlay:

- Each cell filled from a smooth ramp through the five band colours (new design tokens `--heat-band-*`, from a calm neutral to a deep red), under the buildings and above the base map, slightly transparent so streets still read. A smooth ramp, not flat band fills, because on a hot afternoon sun (about 44 °C) and shade (about 38 °C) often both land in the very strong band and would read the same.
- Building and tree shade read as cooler bands without extra lines.

What the numbers should look like (worked with the library): at 38 °C air, 20% humidity and 3 m/s wind, a spot in full sun (sun 45° up, 750 W/m² direct) reads about 45 °C UTCI (very strong), and the same spot in shade reads about 37 °C (strong). That matches the Melbourne street tree study (Coutts, White and Tapper 2016), where tree shade took summer afternoons from very strong to strong heat stress, mainly by cutting radiant heat.

Sketch or screenshot:

<!-- no sketch yet: one desktop screenshot will come with the draft -->

## How we'll know it works

Open the Melbourne CBD at 0.5 km in Drawing and click Heat.

- [ ] The ground is coloured, buildings and water are not, and the legend shares add up to 100%.
- [ ] At 3pm on Hot day, sunny open streets and squares read very strong or extreme, and spots in building or tree shade read at least one band cooler.
- [ ] East-west streets read hotter than north-south ones at midday, and narrow laneways read cooler than wide streets.
- [ ] Moving the time slider from 11am to 5pm moves the cool patches with the shadows, matching Solar Study shadows for the same date and hour.
- [ ] Picking a spot in full sun and one under a street tree shows the tree spot several degrees cooler, with "tree shade" named.
- [ ] Hand-check: a spot in full sun with no buildings nearby matches the library's UTCI for that hour's weather to within 1 °C.
- [ ] The card names the weather station and day, and closing the card removes everything it drew.

## Out of scope

- 3D view of the heat map, roofs, walls and balconies.
- Surface materials (asphalt versus grass versus paving), cool roofs, water features and evening heat stored in surfaces. The ground is treated as one material.
- Air temperature differences across the site (urban heat island cooling from parks or trees). Trees cool here by shade only.
- Real heatwaves: a typical year's hottest day is milder than a record heatwave, and the card says so. A heatwave day (for example from recorded weather) could follow.
- Cold stress, winter wind chill and night-time heat.
- What-if tools (add a tree or a canopy and see the change), and combining with Walkability routes.
- Export and A3 sheets.

## Plan and estimated runs

Plan: bake two summer days of hourly weather per station into the existing wind station files, then measure UTCI per 2 m cell from the existing sun-hours shadow test, Sky angle's ray index, the wind plan field and the tree layer, then add the card and plan colouring.

- Run 1: weather data. A new build step stores Hot day and Summer day hours (temperature, humidity, sun, wind) for every wind station, from the same TMYx file, in `public/heat/stations/` (the wind files are left unchanged). Blast-radius check first, as this touches a data source.
- Run 2: the measuring, with tests: shade (buildings and trees), sky seen, radiant temperature, local wind and UTCI. The sky-seen grid and wind field are worked out in small slices so the page stays responsive; each hour then takes well under a second.
- Run 3: the card, the plan colouring and tokens, and one desktop screenshot.
- About 3 runs, plus up to 2 to 3 polish rounds.
