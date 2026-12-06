export const environmentalScienceClimateSimulations = `
LearnerKits’ Environmental Science & Climate simulations help students investigate how environmental systems respond to change. Students can vary one input, compare it with a baseline, and use a graph or numerical reading to explain the result. The labs cover questions that are hard to test directly in class, from how a neighborhood cools after sunset to what happens to atmospheric carbon dioxide when emissions fall.

Think about the walk to a school gate on a hot afternoon. One route crosses an open stretch of pavement. Another passes under trees. Both routes share the same regional weather, yet the exposure to sun can feel very different. A student can turn that observation into a question about shade, air temperature, or the way a paved neighborhood stores heat. Each question calls for a different measurement, and the simulation gives students a place to practice making that distinction.

## What do students learn from environmental science simulations?

The [Environmental Science & Climate collection](/en/subjects/environmental-science) lets students turn explanations into predictions they can check. Reading that trees can cool a neighborhood introduces a mechanism. Predicting when the difference will be largest, then checking two points on a graph, requires students to reason about how the system changes over time. The same habit transfers to questions about carbon storage, coastal flooding, and renewable electricity.

A useful investigation begins with a baseline, which is a run that other runs can be compared with. Students write down the settings, choose one input to vary, and decide what output to record. For a time series, they should compare the same points in time. If two groups reach different conclusions, they can check whether they chose the same settings, looked at the same hours, or interpreted the same graph line. The setup becomes part of the evidence.

Models also make it easier to revisit an idea at a manageable scale. A class can inspect a full day of electricity demand or compare decades of change in atmospheric carbon dioxide within a lesson. Students can then explain how the timescale of the model matters. An afternoon cooling result says something about daily heating and cooling under the chosen conditions. A carbon cycle result may require following an accumulation over many years.

## Classroom example: How does tree canopy change neighborhood heat?

Imagine a class comparing two versions of the area surrounding its school. The question is whether more tree canopy would change modeled neighborhood air temperature during the afternoon and later that evening. Trees shade surfaces and can cool the surrounding air through evapotranspiration, which includes water released by plants. A student standing under a tree also receives less direct sunlight, so the difference in how warm they feel can involve more than the air temperature. [U.S. EPA guide to using trees and vegetation to reduce heat islands](https://www.epa.gov/heatislands/using-trees-and-vegetation-reduce-heat-islands).

Open the [Urban Heat Island Simulator](/en/simulations/urban-heat-island-simulator) and start with 10% tree canopy, 15% reflective roofs, 10% permeable ground, and a regional daily maximum of 39°C. Record the Neighborhood air reading at 15:00 and 22:00. Then use the Add shade preset from that starting setup, or set Tree canopy to 50% manually. Keep the other three inputs fixed and record the same readings again.

- At 15:00, modeled neighborhood air is 42.8°C with 10% canopy and 41.7°C with 50% canopy.
- At 22:00, modeled neighborhood air is 34.7°C with 10% canopy and 34.1°C with 50% canopy.
- In the separate 30 mm storm calculation, modeled runoff is 21.3 mm with 10% canopy and 16.5 mm with 50% canopy.

The article’s chart plots the two neighborhood temperature curves and the shared regional reference. At 22:00 the neighborhood air remains warmer than the regional reference in both runs. Students can explain the remaining gap using heat storage. Surfaces absorb energy during the day and release it gradually, so the modeled neighborhood takes time to cool. The temperature and storm calculations represent separate scenarios. That distinction matters when a student summarizes what happened during the modeled day.

Ask students to defend a claim using both hours. A student might write, “In this simulation, increasing tree canopy lowered neighborhood air temperature during the afternoon and evening. The difference was larger at 15:00 than at 22:00.” A partner can check that claim using both pairs of readings and identify what the class held constant. For a follow-up, return canopy to 10% and test reflective roofs separately. Compare the temperature curves and check which of the two interventions also affects modeled stormwater runoff.

## How can students connect the model to their school grounds?

Give students a sketch of the school grounds and ask them to mark a paved area, a shaded path, and a patch of soil or grass. Ask which areas receive direct sun during the school day and where water might collect after rain. Even before measuring anything, they can distinguish a question about air temperature from a question about surface temperature or where water flows. These distinctions help them choose equipment and decide which simulation output is relevant.

If the class has suitable air thermometers and safe access, compare two sites at approximately the same time using the same measurement height and a consistent way to shield instruments from direct sun. Have students record cloud cover, surface type, and any obvious wind or shade differences. An infrared thermometer measures surface temperature, so a class using one can report the contrast between surfaces as its own finding. Different materials and site conditions may help explain why measured patterns differ from the model.

The class can extend the investigation with the [Deforestation & Water Cycle Simulator](/en/simulations/deforestation-water-cycle-simulator). Keep rainfall, slope, and forest cover fixed while changing soil compaction. Compare the amount that infiltrates with the amount that runs off. Around the school, pavement and compacted soil can affect how much water enters the ground, and local slopes and drains influence where it ends up. A map of puddles after a storm can prompt questions about those local features. [U.S. EPA overview of urbanization and stormwater runoff](https://www.epa.gov/caddis/urbanization-stormwater-runoff).

## Which climate and environmental simulations should students try next?

### Why can atmospheric carbon dioxide keep rising after emissions fall?

Use the [Carbon Cycle Simulator](/en/simulations/carbon-cycle-simulator) to compare the starting settings with a run that halves human emissions. Ask students to read units before interpreting the graph. Atmospheric concentration in parts per million describes a stock. Emissions and uptake in gigatonnes of carbon dioxide per year describe flows. In the model, concentration can continue rising whenever additions exceed removals. A decline in the rate of addition can therefore slow the rise without reversing it. Students can test this idea by comparing the slopes of the concentration curves and tracking how the modeled sinks respond.

### Can solar power help meet electricity demand after sunset?

In the [Renewable Energy Grid Simulator](/en/simulations/renewable-energy-grid-simulator), compare Solar-heavy, no battery with Add a 400 MWh battery. Look for the hours when solar generation exceeds demand and when solar output drops. Follow battery charging and discharging, then check the total unmet energy for the modeled day. A student who only checks midday may miss what happens at the evening peak. A class discussion can then connect this experiment to a practical planning question about how cloudy days, seasonal demand, or limits on transmission might change the answer.

### How can a community reduce flood exposure during a storm?

In the [Climate Resilience City Builder](/en/simulations/climate-resilience-city-builder), hold storm severity steady and compare a drainage investment with an early warning investment. Follow peak street water and the exposure index. Drainage removes water from modeled streets. An early warning changes exposure by giving people time to respond in the scenario. Choosing which output to prioritize gives students a concrete way to discuss who or what a proposed intervention protects, alongside what the model leaves out about a real community.

## How can teachers use the simulations in one lesson?

Start with five minutes of individual predictions about the two tree-canopy scenarios. Give pairs ten minutes to reproduce both runs and check their results with a neighboring pair. Use the next ten minutes to write a claim supported by the readings at 15:00 and 22:00. Ask each pair to explain why the regional curve stays the same. Finish with a short response identifying one measurement students would collect before making a recommendation about their actual school grounds.

For students new to graphs, focus on the two selected hours and ask them to point to the axes, describe the units, and read one curve at a time. Students ready for a follow-up can choose a third hour and explain how it changes their interpretation. Assess whether students identify the variable they changed, use readings with units, and keep their conclusions tied to the conditions of the run. These criteria work for a written answer, a presentation, or a short science notebook entry.

## Can a classroom simulation predict my city’s temperature or flood risk?

These labs produce experimental results for simplified scenarios. The neighborhood heat model uses hypothetical inputs and omits details such as local street geometry, humidity, and wind. The flood activity represents a fictional catchment. Real estimates require appropriate observations, local information, and a model suited to the question. A student who can say which answer requires more evidence is practicing an important scientific skill. For broader context on climate patterns and their effects, see [OpenStax Biology 2e’s chapter on climate and global climate change](https://openstax.org/books/biology-2e/pages/44-5-climate-and-the-effects-of-global-climate-change).

## How can students use a simulation for a school project?

Choose one question that can be answered with a comparison, such as how vegetation cover changes modeled neighborhood air temperature. Keep a record of the baseline, the input you changed, and your results with units. Include a graph or a small table and write a conclusion that names the scenario. If you collect outdoor measurements, label them with the site, date, and method, and discuss how they compare with your model results. For other starting points, see the [LearnerKits guide to ten interactive climate experiments](/en/articles/climate-change-explained-interactive-experiments).
`;
