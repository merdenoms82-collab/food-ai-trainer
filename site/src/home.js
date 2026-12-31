/* Who is eating: scaling, diets and cooking times */
/* total minutes, then anything to do ahead. Estimated from the steps. */
const TIMES={"r_chicken_alfredo":[30],
"r_spaghetti_meat_sauce":[50],
"r_baked_ziti":[65],
"r_mac_cheese_sausage":[30],
"r_chicken_parmesan":[45],
"r_lasagna":[150],
"r_spaghetti_carbonara":[25],
"r_italian_sausage_peppers":[160],
"r_pasta_primavera":[30],
"r_parmesan_risotto":[45],
"r_italian_stuffed_peppers":[80],
"r_chicken_cacciatore":[65],
"r_pasta_fagioli":[55],
"r_italian_wedding_soup":[60],
"r_chicken_florentine":[40],
"r_taco_bowls":[20, "4 to 8 hours in the slow cooker"],
"r_beef_tacos":[25],
"r_chicken_quesadillas":[35],
"r_beef_burritos":[40],
"r_enchiladas":[60],
"r_chicken_fajitas":[50],
"r_carne_asada_tacos":[30, "4 to 8 hours to marinate"],
"r_texmex_stuffed_peppers":[80],
"r_chorizo_egg_tacos":[65, "1 hour to marinate"],
"r_huevos_rancheros":[30],
"r_chicken_tortilla_soup":[45],
"r_beef_barbacoa":[20, "6 to 8 hours in the slow cooker"],
"r_loaded_nachos":[35],
"r_taco_salad":[70],
"r_chicken_flautas":[40],
"r_salmon_veg":[25],
"r_cheeseburgers_fries":[30],
"r_sloppy_joes":[55],
"r_bbq_chicken_sandwiches":[20, "6 to 24 hours to marinate"],
"r_meatloaf_mashed_potatoes":[80],
"r_chicken_tenders_fries":[40, "4 hours to marinate"],
"r_blt_sandwiches":[30],
"r_beef_pot_roast":[240],
"r_egg_salad_sandwiches":[25],
"r_grilled_chicken_sandwich":[45, "2 to 4 hours to marinate"],
"r_tuna_melt":[45],
"r_french_dip":[40],
"r_chicken_fried_steak":[35],
"r_chicken_waffles":[65],
"r_chicken_stir_fry":[25],
"r_beef_stir_fry":[40],
"r_fried_rice":[20],
"r_teriyaki_chicken_bowl":[25, "30 minutes or more to marinate"],
"r_beef_broccoli":[30],
"r_korean_beef_bowl":[40],
"r_thai_basil_chicken":[15],
"r_chicken_lo_mein":[25],
"r_mongolian_beef":[30],
"r_egg_drop_soup":[15],
"r_general_tsos_chicken":[40],
"r_salmon_teriyaki":[45],
"r_bibimbap":[75, "30 minutes to marinate"],
"r_chicken_pot_pie":[110],
"r_beef_stew":[160],
"r_chili":[45],
"r_loaded_baked_potatoes":[85],
"r_grilled_cheese_tomato_soup":[15],
"r_ham_cheese_sliders":[50],
"r_sheet_pan_sausage_veg":[35],
"r_shepherds_pie":[110, "1 to 2 hours to chill"],
"r_beef_stroganoff":[30],
"r_potato_soup":[40],
"r_tuna_noodle_casserole":[60],
"r_swedish_meatballs":[45],
"r_breakfast_burritos":[35],
"r_bacon_eggs_toast":[25],
"r_pancakes_bacon":[25],
"r_overnight_oats":[10, "8 hours in the fridge"],
"r_avocado_toast_eggs":[10],
"r_berry_smoothie":[5],
"r_egg_veggie_muffins":[50],
"r_french_toast":[20],
"r_veggie_omelette":[15],
"r_greek_yogurt_parfait":[35, "45 minutes to cool"],
"r_sausage_egg_scramble":[10],
"r_shakshuka":[35],
"r_chicken_caesar_salad":[50],
"r_tomato_basil_soup":[100],
"r_black_bean_rice_bowl":[35],
"r_tuna_salad_sandwich":[15],
"r_turkey_avocado_wrap":[25],
"r_greek_salad":[25],
"r_caprese_salad":[10],
"r_steak_salad":[50],
"r_minestrone":[55],
"r_mediterranean_pasta_salad":[30],
"r_chicken_rice_soup":[50],
"r_garlic_roasted_broccoli":[25],
"r_simple_rice_pilaf":[35],
"r_creamy_coleslaw":[20, "20 minutes to rest"],
"r_loaded_mashed_potatoes":[40],
"r_mac_and_cheese":[40],
"r_garlic_bread":[20],
"r_cucumber_tomato_salad":[15],
"r_dinner_rolls":[50, "3 hours to rise"],
"r_french_onion_soup":[110],
"r_deviled_eggs":[35],
"r_roasted_potatoes":[40],
"r_caesar_salad":[25],
"r_onion_rings":[30],
"r_bechamel_sauce":[10],
"r_veloute_sauce":[15],
"r_brown_espagnole_sauce":[35],
"r_classic_tomato_sauce":[5],
"r_hollandaise_sauce":[10],
"r_alfredo_sauce":[10],
"r_marinara_sauce":[55],
"r_pan_sauce":[40],
"r_homestyle_gravy":[10],
"r_basic_vinaigrette":[5],
"r_tartar_sauce":[10],
"r_ranch_dressing":[15],
"r_alabama_white_sauce":[10],
"r_blue_cheese_dressing":[10],
"r_chipotle_mayo":[5],
"r_tzatziki_sauce":[15, "1 hour to chill"],
"r_honey_mustard":[5],
"r_garlic_aioli":[15],
"r_sausage_gravy":[45],
"r_caesar_dressing":[10],
"r_avocado_crema":[5],
"r_white_wine_cream_sauce":[5],
"r_basil_pesto":[10],
"r_shrimp_scampi":[25],
"r_chicken_piccata":[30],
"r_gnocchi_pesto":[35],
"r_creamy_spinach_tortellini":[25],
"r_margherita_pizza":[35],
"r_pepperoni_pizza":[45],
"r_eggplant_parmesan":[120],
"r_penne_arrabbiata":[40],
"r_cacio_e_pepe":[20],
"r_mushroom_risotto":[45],
"r_spaghetti_meatballs":[85],
"r_fish_tacos":[50],
"r_shrimp_tacos":[30],
"r_pork_carnitas_tacos":[35, "7 to 10 hours in the slow cooker"],
"r_chicken_tostadas":[30],
"r_chilaquiles":[30],
"r_chicken_burrito_bowl":[50, "6 hours to marinate"],
"r_pork_pozole":[150],
"r_black_bean_quesadillas":[30],
"r_beef_empanadas":[75],
"r_sweet_potato_tacos":[60],
"r_pork_chops_apples":[35],
"r_fried_chicken":[50],
"r_pulled_pork_sandwiches":[420],
"r_philly_cheesesteaks":[30],
"r_buffalo_wings":[90],
"r_roast_chicken_potatoes":[125],
"r_bbq_ribs":[200],
"r_jambalaya":[60],
"r_chili_dogs":[210],
"r_club_sandwiches":[30],
"r_pad_thai":[35],
"r_thai_green_curry":[35],
"r_butter_chicken":[40, "3 to 24 hours to marinate"],
"r_chickpea_curry":[40],
"r_chicken_ramen":[25],
"r_shrimp_fried_rice":[30],
"r_kung_pao_chicken":[40],
"r_crispy_tofu_stir_fry":[50],
"r_sweet_sour_pork":[50, "18 to 24 hours to marinate"],
"r_chicken_satay":[35, "4 hours to marinate"],
"r_sesame_noodles":[15],
"r_chicken_noodle_soup":[95],
"r_white_chicken_chili":[45],
"r_broccoli_cheddar_soup":[35],
"r_lentil_soup":[55],
"r_butternut_squash_soup":[55],
"r_stuffed_cabbage_rolls":[80],
"r_beef_goulash":[60],
"r_creamy_tuscan_chicken":[30],
"r_fish_chips":[45],
"r_country_chicken_stew":[110],
"r_eggs_benedict":[25],
"r_berry_waffles":[25],
"r_blueberry_muffins":[50],
"r_egg_cheese_breakfast_sandwiches":[60],
"r_banana_bread":[85],
"r_banana_oatmeal":[65],
"r_spinach_quiche":[90],
"r_sweet_potato_hash":[45],
"r_smoked_salmon_bagels":[60, "a night in the fridge"],
"r_berry_crepes":[30, "1 hour to rest"],
"r_cobb_salad":[40],
"r_chicken_salad_sandwiches":[30],
"r_falafel_pitas":[45, "4 hours to soak"],
"r_quinoa_veggie_bowl":[40],
"r_nicoise_salad":[40],
"r_chicken_gyros":[45, "2 to 24 hours to marinate"],
"r_cuban_sandwiches":[20],
"r_strawberry_spinach_salad":[15],
"r_pesto_chicken_panini":[30],
"r_black_bean_soup":[60],
"r_mexican_street_corn":[40],
"r_garlic_green_beans":[15],
"r_roasted_asparagus":[15],
"r_cornbread":[50],
"r_sweet_potato_fries":[45],
"r_potato_salad":[35, "2 hours to chill"],
"r_honey_glazed_carrots":[35],
"r_garlic_mushrooms":[35],
"r_brussels_sprouts_bacon":[50],
"r_scalloped_potatoes":[120],
"r_guacamole":[10],
"r_pico_de_gallo":[15, "15 minutes to chill"],
"r_thai_peanut_sauce":[5],
"r_chimichurri":[10],
"r_hummus":[10],
"r_nacho_cheese_sauce":[10],
"r_thousand_island_dressing":[5],
"r_creamy_mushroom_sauce":[20],
"r_cajun_chicken_pasta":[30],
"r_sesame_chicken":[35],
"r_chicken_marsala":[40],
"r_quiche_lorraine":[100],
"r_chicken_adobo":[50, "a few hours to marinate"],
"r_taco_soup":[30],
"r_baked_drumsticks":[50],
"r_tomato_spinach_pasta":[30],
"r_creamy_garlic_chicken":[30],
"r_peanut_tofu":[55],
"r_chicken_tikka_masala":[50, "1 hour to marinate"],
"r_tuna_pasta":[20],
"r_tuna_patties":[20],
"r_red_beans_rice":[130, "a night to soak the beans"],
"r_mexican_beef_rice":[40],
"r_beef_rice_veg":[45],
"r_unstuffed_peppers":[40],
"r_beef_taco_pasta":[30],
"r_cheeseburger_casserole":[35],
"r_chili_pasta":[35],
"r_honey_garlic_chicken":[20],
"r_honey_mustard_thighs":[55],
"r_mexican_rice":[35],
"r_frittata":[30],
"r_aglio_olio":[20],
"r_puttanesca":[25],
"r_hamburger_soup":[55],
"r_vegetable_beef_soup":[125],
"r_potato_chickpea_stew":[65],
"r_macaroni_salad":[30],
"r_baked_beans":[75],
"r_pork_chops_mushroom":[35],
"r_baked_pork_chops":[40],
"r_banana_pancakes":[25],
"r_pb_banana_smoothie":[5],
"r_garlic_dijon_salmon":[25],
"r_garlic_butter_cod":[30],
"r_roasted_cauliflower":[30]};

const BATCH=[.25,.5,1,1.5,2,3,4];
const FR=[[0,''],[.125,'1/8'],[.25,'1/4'],[1/3,'1/3'],[.5,'1/2'],[2/3,'2/3'],[.75,'3/4'],[1,'']];
const nice=n=>{let w=Math.floor(n+1e-6);const f=n-w,b=FR.reduce((a,x)=>Math.abs(x[0]-f)<Math.abs(a[0]-f)?x:a);if(b[0]===1)w++;return[w||'',b[1]].filter(Boolean).join(' ')||'1/8'};
const spoon=n=>{const w=Math.floor(n+1e-6);return w+[0,.125,.25,.5,.75,1].reduce((a,x)=>Math.abs(x-(n-w))<Math.abs(a-(n-w))-1e-6?x:a)};
const val=t=>t.split(' ').reduce((s,x)=>s+(x.includes('/')?x.split('/')[0]/x.split('/')[1]:+x),0);
const ONE={cups:'cup',cloves:'clove',stalks:'stalk',slices:'slice',cans:'can',packs:'pack',heads:'head',bunches:'bunch',packets:'packet',boxes:'box',bags:'bag',leaves:'leaf',pints:'pint',fillets:'fillet',loaves:'loaf',quarts:'quart',sprigs:'sprig',thighs:'thigh',chops:'chop',cubes:'cube',tortillas:'tortilla',racks:'rack',patties:'patty',cutlets:'cutlet',balls:'ball',rounds:'round',glasses:'glass',pieces:'piece',piles:'pile',eggs:'egg',ladles:'ladle',peppers:'pepper',sheets:'sheet',tablespoons:'tablespoon',stems:'stem',pizzas:'pizza'},MANY=Object.fromEntries(Object.entries(ONE).map(x=>x.reverse()));
const WHOLE=/^(cloves?|slices?|leaves|leaf|fillets?|thighs?|chops?|patt(y|ies)|cutlets?|balls?|rounds?|glass(es)?|pieces?|piles?|sprigs?|cubes?|tortillas?|eggs?|sheets?|stems?|pizzas?)$/;
const N='(\\d+ \\d\\/\\d|\\d+\\/\\d|\\d+(?:\\.\\d+)?)';
/* one amount and its unit, times f. Small cups turn into tablespoons, small tablespoons into teaspoons */
function amt(n,n2,u,f,whole){let a=val(n)*f,b=n2?val(n2)*f:0;
  if(!n2&&/^cups?$/.test(u)&&a<.24){a*=16;u='tbsp';a=Math.max(1,Math.round(a))}
  if(!n2&&u==='tbsp'&&a<.9){a*=3;u='tsp'}else if(!n2&&u==='tsp'&&a>=3&&f>1&&Math.abs(a/1.5-Math.round(a/1.5))<.01){a/=3;u='tbsp'}
  if(!n2&&/^cups?$/.test(u)&&Math.abs(a-.375)<.03){a=6;u='tbsp'}
  if(u==='tsp'&&!n2&&a<.1)return'a pinch';if(u==='tsp'){a=spoon(a);b=b&&spoon(b)}
  if(whole||WHOLE.test(u)){a=Math.max(1,Math.ceil(a-1e-6));b=b&&Math.max(1,Math.ceil(b-1e-6))}
  const top=b||a,x=u&&(top>1?MANY[u]||u:ONE[u]||u);return nice(a)+(b&&nice(b)!==nice(a)?' to '+nice(b):'')+(u?' '+x:'')}
const UNIT_T='(cups?|tsp|tbsp|oz|lb|cloves?|stalks?|slices?|cans?|packs?|heads?|bunch(?:es)?|packets?|box(?:es)?|bags?|leaves|pints?|fillets?|loa(?:f|ves)|sprigs?|thighs|chops|cubes?|tortillas|racks|peppers?|sheets|stems)';
function scaleAmount(t,f,whole){t=t.replace(/\d+\.\d+/g,x=>nice(+x));if(f===1)return t;return t.replace(new RegExp(N+'(?: to '+N+')?(?: '+UNIT_T+'\\b)?','g'),(m,a,b,u,at)=>{const pre=t.slice(0,at),post=t.slice(at+m.length);
  if(/^ ?-?inch|^ can\b|^ block|^(-|\/)/.test(post)&&u==='oz'||/^ inch|^ batch/.test(post)||/\b(cans?|packets?|boxe?s?|each) \([^)]*$/.test(pre)||/^ each/.test(post)&&u)return m;const x=amt(a,b,u||'',f,whole);return x==='a pinch'&&/^ [a-z]/.test(post)?x+' of':x}).replace(/^1 (large |thin )slices/,'1 $1slice')}
/* steps: total amounts are scaled, sizes and per-piece amounts are not */
const PER=/^(?: of)? ?(?:filling\b|batter|oil each|at a time|onto half|on each|sauce on|sauce, leaving|in it|slices of cheese and|can\b)/;
const UNIT_S='(cups?|tsp|tbsp|oz|lb|quarts?|garlic cloves?|bay lea(?:f|ves)|rosemary sprigs?|patties|cutlets|balls|rounds|glasses|pieces|piles|large pizzas|sprigs|ladles)';
function scaleStep(s,f){if(f===1)return s;return s.replace(new RegExp(N+'(?: (?:to|or) '+N+')?( heaping)? '+UNIT_S+'\\b','g'),(m,a,b,h,u,at)=>{if(PER.test(s.slice(at+m.length)))return m;const w=u.split(' '),x=w.pop();let r=amt(a,b,x,f);if(r==='a pinch')return r+' of';return w.length||h?r.replace(/ ([a-z]+)$/,(h||'')+(w.length?' '+w.join(' '):'')+' $1'):r}).replace(/\binto (\d+) and\b/g,(m,a)=>`into ${Math.max(1,Math.ceil(a*f))} and`)}

/* what is in a dish. Cautious: anything that usually holds a food counts as holding it */
const T=s=>new Set(s.split(','));
const HAS={
 milk:T('milk,butter,parmesan,cheese,mozzarella,ricotta,cheddar cheese,sour cream,swiss cheese,blue cheese,feta cheese,cream cheese,provolone,pepper jack,american cheese,goat cheese,cottage cheese,heavy cream,half and half,buttermilk,greek yogurt,flavored yogurt,whipped cream,ice cream,evaporated milk,pesto,frozen pizza,naan,croissants,brioche buns,canned biscuits,crescent rolls,muffins,pancake mix,frozen waffles,tortellini,frozen ravioli,cream of mushroom soup,cream of chicken soup,chocolate chips,cornbread mix,meatballs,dinner rolls,stuffing mix,hamburger buns,hot dog buns,string cheese,mac and cheese,ranch dressing'),
 eggs:T('ranch dressing,eggs,egg yolks,mayonnaise,egg noodles,brioche buns,meatballs,frozen waffles,muffins,tortellini,frozen ravioli,ramen noodles,croissants,cornbread mix,pancake mix,lasagna noodles'),
 fish:T('salmon,white fish,tuna,smoked salmon,canned salmon,sardines,anchovies,fish sticks,fish sauce,Worcestershire sauce'),
 shellfish:T('shrimp,crab,scallops,mussels,oyster sauce,curry paste,frozen dumplings'),
 nuts:T('almonds,walnuts,cashews,almond milk,almond butter,pesto,granola'),
 peanuts:T('peanuts,peanut butter'),
 wheat:T('mac and cheese,flour,bread,bread crumbs,pasta,spaghetti,macaroni,penne,orzo,couscous,lasagna noodles,egg noodles,ramen noodles,flour tortillas,pie crust,dinner rolls,hamburger buns,brioche buns,hoagie rolls,hot dog buns,baguette,croissants,naan,pita bread,bagels,english muffins,muffins,pizza dough,soy sauce,teriyaki sauce,hoisin sauce,oyster sauce,gochujang,canned biscuits,crescent rolls,frozen pizza,frozen waffles,chicken nuggets,fish sticks,frozen dumplings,frozen ravioli,tortellini,gnocchi,cereal,granola,crackers,pretzels,stuffing mix,cornbread mix,pancake mix,meatballs,cream of mushroom soup,cream of chicken soup,enchilada sauce,sloppy joe sauce,bread flour,rolled oats,tomato soup'),
 soy:T('ranch dressing,soy sauce,tofu,edamame,teriyaki sauce,hoisin sauce,oyster sauce,gochujang,chocolate chips,cream of mushroom soup,cream of chicken soup,ramen noodles,frozen dumplings,chicken nuggets,meatballs,tuna,Worcestershire sauce'),
 sesame:T('sesame oil,tahini,hamburger buns,brioche buns,bagels,hoisin sauce,gochujang'),
 pork:T('lunch meat,bologna,bacon,ham,pork shoulder,pork chops,pork ribs,pork tenderloin,ground pork,sausage,pepperoni,salami,bratwurst,chorizo,hot dogs,baked beans,frozen dumplings,meatballs'),
 beef:T('bologna,ground beef,beef sirloin,beef stew meat,beef roast,steak,deli roast beef,corned beef,beef broth,hot dogs,meatballs,salami'),
 meat:T('chicken,turkey,chicken wings,whole chicken,ground turkey,ground chicken,chicken drumsticks,rotisserie chicken,turkey bacon,lamb,chicken broth,cream of chicken soup,chicken nuggets,ramen noodles'),
 honey:T('honey')};
const SAYS={milk:/\b(ranch|milk|butter|cream|cheese|yogurt|parmesan|mozzarella|feta|cheddar|ghee)\b/i,eggs:/\beggs?\b|mayonnaise|meringue|brioche|hawaiian|hollandaise|aioli|ranch dressing/i,fish:/\b(fish|anchov\w+|salmon|tuna|cod|tilapia|worcestershire)\b/i,shellfish:/\b(shrimps?|prawns?|crab|clams?|mussels?|oyster|scallops?|lobster)\b/i,nuts:/\b(almonds?|walnuts?|pecans?|cashews?|pistachios?|hazelnuts?|pine nuts?)\b/i,peanuts:/\bpeanuts?\b/i,wheat:/\b(flour|bread|panko|breadcrumbs?|beer|ale|cooking wine|black vinegar|farro|barley|puff pastry)\b/i,soy:/\b(ranch|soy|tofu|miso)\b/i,sesame:/sesame|tahini|everything bagel|za.atar|hummus/i,pork:/\b(bacon|pancetta|prosciutto|ham|pork|chorizo|pepperoni|salami|sausages?|guanciale|refried)\b/i};
/* packaged foods where some brands hold it. Used only for what a home leaves out, not for the diet, and shown as "possibly" */
const BREADS='bread,bread crumbs,dinner rolls,hamburger buns,hot dog buns,hoagie rolls,brioche buns,baguette,pita bread,naan,croissants,english muffins,bagels,pizza dough,canned biscuits,crescent rolls,muffins,stuffing mix',MEATS='sausage,hot dogs,bratwurst,chorizo,ham,pepperoni,salami,meatballs,corned beef,deli roast beef,turkey bacon,rotisserie chicken,chicken nuggets,fish sticks,lunch meat,bologna,potato chips';
const MAY={
 sesame:T(BREADS+',crackers,pretzels,cereal,granola,teriyaki sauce,ramen noodles,frozen dumplings,frozen pizza,chicken nuggets,fish sticks,meatballs,popcorn,curry paste,salad mix'),
 eggs:T(BREADS+',mac and cheese,gnocchi,pie crust,pasta,frozen dumplings,frozen pizza,chicken nuggets,fish sticks,ice cream,prepared horseradish,pancake mix,sausage,crackers'),
 milk:T(BREADS+','+MEATS+',tuna,flour tortillas,pie crust,gnocchi,frozen french fries,tater tots,frozen hash browns,crackers,cereal,granola,tomato soup,pasta sauce,enchilada sauce,chicken broth,beef broth,vegetable broth,ramen noodles,prepared horseradish,curry paste'),
 soy:T(BREADS+','+MEATS+',mayonnaise,flour tortillas,taco shells,pie crust,crackers,cereal,granola,chicken broth,beef broth,vegetable broth,bbq sauce,curry paste,tomato soup,pasta sauce,enchilada sauce,sloppy joe sauce,peanut butter,frozen french fries,tater tots,frozen hash browns,frozen pizza,frozen waffles,frozen ravioli,tortellini,pancake mix,cornbread mix,prepared horseradish,fish sauce,popcorn,pesto,hot sauce'),
 wheat:T(MEATS+',chicken broth,beef broth,vegetable broth,bbq sauce,curry paste,frozen french fries,tater tots,frozen hash browns,corn tortillas,taco shells,tostada shells,tortilla chips,cornmeal,pasta sauce,chipotle peppers,adobo sauce,fish sauce,Worcestershire sauce,chocolate chips,ice cream,prepared horseradish,mustard,popcorn,flavored yogurt'),
 nuts:T('bread,cereal,muffins,crackers,chocolate chips,ice cream,peanuts,peanut butter,croissants,frozen waffles,pancake mix'),
 peanuts:T('almonds,walnuts,cashews,almond butter,granola,cereal,chocolate chips,ice cream,curry paste,crackers,pretzels'),
 fish:T('bbq sauce,curry paste,sloppy joe sauce'),
 shellfish:T('fish sauce,ramen noodles,fish sticks'),
 pork:T('flour tortillas,pie crust,canned biscuits,beans,gnocchi,chicken broth,beef broth'),
 beef:T('sausage,bratwurst,pepperoni,frozen french fries,tater tots,chicken nuggets')};
/* of those, the ones that hold it so often that the recipe is left out. For the others the recipe stays and names the label to read */
const OFTEN={sesame:T(BREADS+',crackers,frozen dumplings,frozen pizza'),eggs:T('gnocchi,frozen dumplings,chicken nuggets,ice cream,muffins,pancake mix,croissants,brioche buns'),milk:T(BREADS+',hot dogs,meatballs,chicken nuggets,fish sticks,gnocchi,enchilada sauce,cereal,granola'),soy:T(BREADS+',mayonnaise,meatballs,chicken nuggets,fish sticks,crackers,ramen noodles,frozen pizza,sloppy joe sauce,frozen dumplings'),wheat:T('meatballs,chicken nuggets,fish sticks,frozen french fries,tater tots'),nuts:T('granola,cereal,muffins,ice cream,peanuts,almond butter'),peanuts:T('almond butter,granola,cereal'),shellfish:T('ramen noodles'),pork:T('sausage,hot dogs,bratwurst,chorizo'),beef:T('sausage,hot dogs')};
/* seasoning mixes and stock cubes are packaged too */
const MIX=/seasoning|stock|bouillon|curry powder|\branch\b|au jus/i,MIXES=['wheat','milk','soy'];
/* sold as vegetable oil, often soybean */
const VEGOIL=/\b(vegetable|cooking|frying) oil|vegetable or canola oil/i;
const VEGSWAP=/broth|stock/i;
function contains(r){const out=new Set(),words=[];for(const[k,,n,t]of r.i){const swap=/broth/.test(k)&&/vegetable/i.test(n);for(const h in HAS)if(HAS[h].has(k)&&!(swap&&(h==='meat'||h==='beef')))out.add(h);words.push(n,t);if(!swap&&/\b(beef|steak|lamb|pastrami|bouillon)\b/i.test(n)&&!/baking/i.test(n))out.add(/lamb$/i.test(n)?'meat':'beef')}
  const hay=[r.n,...words,...r.s].join(' . ').replace(/peanut butter/gi,'peanut').replace(/almond (butter|milk)/gi,'almond').replace(/coconut (milk|cream|butter)|cream of tartar|butternut|cornbread|flour tortillas?|corn flour|rice noodles/gi,' ');
  for(const h in SAYS)if(SAYS[h].test(hay))out.add(h);if(['pork','beef'].some(h=>out.has(h)))out.add('meat');return out}
const DIETS=[['any','We eat everything',[]],['fish','Fish, no meat',['meat']],['veg','Vegetarian',['meat','fish','shellfish']],['vegan','Vegan',['meat','fish','shellfish','milk','eggs','honey']]];
const AVOID=[['peanuts','Peanuts'],['nuts','Tree nuts'],['milk','Dairy'],['eggs','Eggs'],['wheat','Wheat and gluten'],['soy','Soy'],['sesame','Sesame'],['fish','Fish'],['shellfish','Shellfish'],['pork','Pork'],['beef','Beef']];
/* what the food costs at home always follows the prices in MASTER */
for(const r of RECIPES)r.h=Math.round(r.i.reduce((s,[k,q])=>s+(MASTER[k].st?0:q*MASTER[k].p/MASTER[k].s),0)*100)/100;
const HOLDS=new Map(RECIPES.map(r=>[r.id,contains(r)])),RAW=new Map(RECIPES.map(r=>[r.id,{i:r.i,s:r.s,p:r.p,h:r.h}]));
const MAYBE=new Map(RECIPES.map(r=>[r.id,new Set(Object.keys(OFTEN).filter(h=>!HOLDS.get(r.id).has(h)&&r.i.some(l=>OFTEN[h].has(l[0]))))]));
/* labels to read for one leave-out choice: every packaged food in the recipe that some brands make with it */
const labels=(r,h)=>[...new Set(RAW.get(r.id).i.filter(l=>MAY[h]&&MAY[h].has(l[0])||MIXES.includes(h)&&MIX.test(l[2])||h==='soy'&&VEGOIL.test(l[2])).map(l=>MIX.test(l[2])||VEGOIL.test(l[2])?l[2].replace(/\s*\(.*/,''):l[0]))];
const avoided=h=>[...new Set([...DIETS.find(d=>d[0]===h.diet)[2],...h.avoid])];
const extraWords=h=>h.also.toLowerCase().split(/[,;\n]|\band\b/).map(w=>w.trim()).filter(w=>w.length>2).map(w=>w.replace(/ies$/,'y').replace(/(oes|s)$/,m=>m==='oes'?'o':'').replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
/* the reasons a dish is off the table for this home */
function blocks(r,h){const has=HOLDS.get(r.id),raw=RAW.get(r.id),a=avoided(h).filter(k=>has.has(k)).map(k=>({meat:'meat',honey:'honey'}[k]||AVOID.find(x=>x[0]===k)[1].toLowerCase()));for(const k of h.avoid)if(MAYBE.get(r.id).has(k))a.push('possibly '+AVOID.find(x=>x[0]===k)[1].toLowerCase());
  const food=[r.n,...raw.i.flatMap(l=>[l[0],l[2]])].join(' . ').replace(/olive oil/gi,'oil'),all=food+raw.s.join(' ').replace(/olive oil/gi,'oil');for(const w of extraWords(h))if(new RegExp('\\b'+w,'i').test(w==='pepper'?food:all))a.push(w);return a}
/* what a person would pay out for one plate. Low estimates, so savings are not oversold */
const PLATE={lunch:9,breakfast:7,side:4,sauce:1},plateOut=r=>Math.max(RAW.get(r.id).p/r.src.sv,PLATE[r.c]||10);
const defBatch=(r,n)=>{const l=BATCH.filter(f=>f>=.5||r.src.sv>=12);return l.find(f=>r.src.sv*f>=n-.01)||4};
/* rewrite every recipe for this home: amounts, steps and money */
function fit(home,batch){for(const r of RECIPES){const w=RAW.get(r.id),f=batch[r.id]||defBatch(r,home.n);r.f=f;r.makes=Math.max(1,Math.round(r.src.sv*f));r.eat=Math.min(home.n,r.makes);
  r.i=w.i.map(([k,q,n,t])=>{const egg=/^egg/.test(k)&&MASTER[k].u==='whole';return[k,egg?Math.ceil(q*f-1e-6):Math.round(q*f*1000)/1000,n,scaleAmount(t,f,egg)]});r.s=w.s.map(s=>scaleStep(s,f));
  r.p=Math.round(plateOut(r)*r.eat*100)/100;r.h=Math.round(w.h/r.src.sv*r.eat*100)/100}}
const spare=r=>Math.floor(r.makes/r.eat)-1;
const mins=r=>TIMES[r.id][0],clock=r=>{const m=mins(r);return m<90?m+' min':(Math.round(m/30)/2+' hours').replace('.5',' 1/2')};
