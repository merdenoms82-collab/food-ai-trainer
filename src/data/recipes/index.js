import italian from './italian.js';
import mexican from './mexican.js';
import american from './american.js';
import asian from './asian.js';
import comfort from './comfort.js';
import breakfast from './breakfast.js';
import lunch from './lunch.js';
import side from './side.js';
import sauce from './sauce.js';
import dessert from './dessert.js';
import homemadeMixes from './homemade-mixes.js';

/** Every published recipe, grouped by category. */
export const recipeRecords = [
  ...italian,
  ...mexican,
  ...american,
  ...asian,
  ...comfort,
  ...breakfast,
  ...lunch,
  ...side,
  ...sauce,
  ...dessert,
  ...homemadeMixes,
];
