/** Food safety answers, based on FoodSafety.gov and the USDA. The first matching pattern wins. */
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
    pattern:
      /\b(left|leave|leaving|sat|sit|sits|sitting|stayed|been|forgot|forgotten)\b.*\b(overnight|all (night|day)|on the (counter|table|stove)|in the car|out(?! of\b)|out of the (fridge|refrigerator|freezer))\b|\bout (overnight|all (night|day)|on the counter|for .*(hour|minute|day)s?)|room temp/,
    except: /left out (the|an?|some|my)\b(?!.*(overnight|night|counter|hour))/,
    answer:
      'Throw it out if it was out of the fridge for more than 2 hours, or more than 1 hour above 90°F. That goes for meat, fish, eggs, dairy, cooked rice and leftovers. Cooking or reheating it does not always make it safe.',
  },
  {
    pattern:
      /\bsmell(s|ed|ing|y)?\b.*\b(bad|off|weird|funny|sour|strange|wrong|odd|rotten)\b|\b(slimy|slime|mold|moldy|mould|mouldy|spoiled|rotten|rancid)\b.*\b(chicken|meat|beef|pork|turkey|fish|milk|eggs?|ham|bread|cheese|still|ok|okay|safe)\b|\b(is|are|has|have|looks?|feels?|got|went|gone|turned)\b.*\b(slimy|sticky|mold|moldy|mould|mouldy|spoiled|rotten|rancid|sour|gr[ae]y)\b(?! cream)/,
    answer:
      'Throw it out, and don’t taste it to check. A bad smell, slime or mold means it has spoiled. Food can also be unsafe with no sign at all, so go by how long and how cold it was kept.',
  },
  {
    pattern: /\b(re-?)?(freeze|freezing|frozen again|refrozen)\b/,
    answer:
      'Freeze food while it is still fresh, in a sealed bag or box with the date on it. Meat thawed in the fridge can be frozen again. If it was thawed in cold water or the microwave, cook it first. Don’t freeze anything that was out for more than 2 hours.',
  },
  {
    pattern: /thaw|defrost/,
    answer:
      'Thaw meat in the fridge, not on the counter. In a hurry, seal it in a bag in cold water and change the water every 30 minutes, or use the microwave. After either of those, cook it right away.',
  },
  {
    pattern:
      /leftover|left over|reheat|keep in the fridge|how long .*(keep|last|good)|still (good|ok|okay|safe)|(good|ok|okay|safe|fine) to (eat|use|drink)|(?<!what )can (i|we|you) still (eat|use|drink)|gone? (off|bad)|expired|past (its|the) date/,
    answer:
      'Put cooked food in the fridge within 2 hours, eat it within 3 days and reheat it to 165°F. Raw chicken, ground meat and fish keep 1 to 2 days in the fridge, and steaks, chops and roasts 3 to 5. You can’t always see or smell bad food, so when in doubt, throw it out.',
  },
  {
    pattern:
      /temperature|how hot|thermometer|done inside|what temp|cooked through|under.?cooked|(is|still|eat|bit|little) .*\b(pink|raw)\b|\bpink (chicken|pork|turkey|meat|beef|burgers?|in)\b/,
    answer:
      'Color can’t tell you if meat is done. Use a food thermometer in the thickest part. Poultry and leftovers 165°F, ground meat 160°F, fish 145°F. Whole cuts of beef or pork 145°F, then a 3-minute rest.',
  },
];
