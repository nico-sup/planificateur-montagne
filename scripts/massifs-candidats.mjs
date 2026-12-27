// Secteurs à mesurer : pays, massif, village de départ, latitude, longitude. Le reste est calculé par mesurer-massifs.mjs.
export default `
fr|Queyras|Ceillac|44.668|6.777
fr|Haute-Ubaye|Saint-Paul-sur-Ubaye|44.515|6.751
fr|Clarée et Cerces|Névache|45.019|6.607
fr|Écrins, Vallouise|Vallouise|44.846|6.489
fr|Écrins, Valgaudemar|La Chapelle-en-Valgaudémar|44.818|6.195
fr|Vanoise|Pralognan-la-Vanoise|45.381|6.722
fr|Haute-Maurienne|Bonneval-sur-Arc|45.371|7.047
fr|Beaufortain|Beaufort|45.719|6.573
fr|Mont-Blanc sud|Les Contamines-Montjoie|45.822|6.728
fr|Haut-Giffre|Sixt-Fer-à-Cheval|46.056|6.776
fr|Mercantour|Saint-Martin-Vésubie|44.070|7.256
fr|Belledonne|Allemond|45.132|6.040
fr|Vercors|Gresse-en-Vercors|44.902|5.567
fr|Gavarnie|Gavarnie|42.734|-0.009
fr|Pyrénées, Cauterets|Cauterets|42.889|-0.114
fr|Val d’Azun|Arrens-Marsous|42.958|-0.207
fr|Haute-Ariège|Mérens-les-Vals|42.657|1.836
fr|Corse, Monte Cinto|Calacuccia|42.336|9.012
fr|Corse, Monte d’Oro|Vivario|42.172|9.171
fr|Sancy|Mont-Dore|45.575|2.809
ch|Val d’Hérens|Arolla|46.025|7.483
ch|Val d’Anniviers|Zinal|46.135|7.626
ch|Alpes bernoises|Kandersteg|46.495|7.674
ch|Uri et Titlis|Engelberg|46.820|8.401
ch|Gothard|Andermatt|46.636|8.594
ch|Haut-Tessin|Fusio|46.443|8.663
ch|Engadine|Scuol|46.797|10.298
ch|Alpes glaronaises|Elm|46.919|9.173
it|Valgrisenche|Valgrisenche|45.630|7.064
it|Grand Paradis|Cogne|45.608|7.356
it|Val Maira|Acceglio|44.474|6.991
it|Alpes maritimes italiennes|Entracque|44.240|7.398
it|Mont Rose, Valsesia|Alagna Valsesia|45.853|7.937
it|Valmalenco|Chiesa in Valmalenco|46.266|9.849
it|Ortles|Solda|46.516|10.595
it|Dolomites, Cortina|Cortina d’Ampezzo|46.537|12.136
it|Dolomites, Val Gardena|Selva di Val Gardena|46.555|11.757
it|Dolomites, Pale di San Martino|San Martino di Castrozza|46.262|11.802
it|Dolomites de Brenta|Molveno|46.142|10.964
it|Dolomites du Frioul|Forni di Sopra|46.421|12.585
it|Gran Sasso|Pietracamela|42.523|13.554
at|Stubai|Neustift im Stubaital|47.109|11.310
at|Zillertal|Ginzling|47.099|11.846
at|Ötztal|Vent|46.859|10.912
at|Silvretta|Galtür|46.968|10.187
at|Grossglockner|Kals am Großglockner|47.004|12.646
at|Tauern de Schladming|Schladming|47.394|13.687
at|Arlberg et Lechtal|Lech|47.208|10.142
es|Aneto et Posets|Benasque|42.606|0.523
es|Encantats|Espot|42.577|1.087
es|Ordesa|Torla|42.627|-0.112
es|Vallée de Tena|Sallent de Gállego|42.771|-0.333
es|Picos de Europa|Sotres|43.232|-4.744
es|Sierra Nevada|Capileira|36.961|-3.359
es|Vallée de Núria|Queralbs|42.350|2.163
ad|Andorre, vallée d’Ordino|El Serrat|42.613|1.539
ad|Andorre, vallée d’Incles|Soldeu|42.577|1.667
si|Bohinj et Triglav|Stara Fužina|46.287|13.890
si|Vallée de la Soča|Trenta|46.380|13.753
si|Alpes de Kamnik|Kamniška Bistrica|46.327|14.588
de|Alpes d’Allgäu|Oberstdorf|47.409|10.279
de|Wetterstein|Garmisch-Partenkirchen|47.492|11.095
de|Alpes de Berchtesgaden|Ramsau bei Berchtesgaden|47.607|12.899
no|Jotunheimen|Gjendesheim|61.495|8.810
no|Hurrungane|Turtagrø|61.504|7.801
no|Rondane|Mysusæter|61.806|9.683
no|Hardangervidda nord|Finse|60.602|7.504
sk|Hautes Tatras|Starý Smokovec|49.139|20.221
pl|Tatras polonaises|Zakopane|49.292|19.955
ro|Monts Bucegi|Bușteni|45.410|25.537
ro|Monts Făgăraș|Victoria|45.730|24.700
ro|Retezat|Nucșoara|45.480|22.900
bg|Pirin|Bansko|41.838|23.489
bg|Rila|Govedartsi|42.258|23.470
gr|Olympe|Litochoro|40.103|22.503
me|Durmitor|Žabljak|43.155|19.123
al|Alpes albanaises|Theth|42.396|19.774
gb|Lochaber|Glencoe|56.682|-5.102
is|Landmannalaugar|Landmannalaugar|63.991|-19.061
ma|Haut Atlas, Toubkal|Imlil|31.137|-7.919
np|Khumbu|Lukla|27.687|86.731
jp|Alpes japonaises|Kamikochi|36.249|137.638
`.trim().split('\n').map(l => { const [pays, massif, lieu, lat, lon] = l.split('|'); return { pays, massif, lieu, coord: [+lon, +lat] }; });
