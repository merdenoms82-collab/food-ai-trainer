/** Food safety answers, based on FoodSafety.gov. The first matching pattern wins. */
export const safetyAnswers = [
  {
    pattern:
      /poison|(throw|threw|throwing) up|vomit|(feel|feeling|got|getting) (sick|ill)|allergic reaction|can.?t breathe|chok(e|ing)/,
    answer:
      'I can’t help with someone feeling ill. In the US, call Poison Control at 1-800-222-1222, or 911 if it is an emergency.',
  },
  {
    pattern: /allerg|celiac|coeliac|anaphyl|cross.?contact|safe for (my|a|the|him|her|them)/,
    answer:
      'I can’t tell you a food is safe for an allergy. Tap the people button at the top to choose what your home leaves out, and I will stop suggesting those recipes. I can still miss things, so always read the label.',
  },
  {
    pattern: /thaw|defrost/,
    answer:
      'Thaw meat in the fridge, not on the counter. In a hurry, seal it in a bag in cold water and change the water every 30 minutes, or use the microwave. After either of those, cook it right away.',
  },
  {
    pattern:
      /leftover|left over|reheat|keep in the fridge|how long .*(keep|last|good)|still (good|ok|okay|safe)|gone? (off|bad)|expired|past (its|the) date/,
    answer:
      'Put cooked food in the fridge within 2 hours, eat it within 3 days and reheat it to 165°F. Raw chicken, ground meat and fish keep 1 to 2 days in the fridge, and steaks, chops and roasts 3 to 5. You can’t always see or smell bad food, so when in doubt, throw it out.',
  },
  {
    pattern: /temperature|how hot|thermometer|done inside|what temp|cooked through|pink in/,
    answer:
      'Use a food thermometer in the thickest part. Poultry and leftovers 165°F, ground meat 160°F, fish 145°F. Whole cuts of beef or pork 145°F, then a 3-minute rest.',
  },
];
