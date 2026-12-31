// Privacy page, terms and credits. Drafts, not reviewed by a lawyer.
// While OWNER is empty the site is a private trial and the pages say so. build.py refuses to make the public version until all three are filled in.
const OWNER={name:'',email:'',date:''};
// Raise this when the terms change in an important way: everyone is asked to agree again.
const TERMS_VERSION='1';
const WHO=OWNER.name||'its owner',MAIL=OWNER.email?`<a href="mailto:${OWNER.email}">${OWNER.email}</a>`:'',SINCE=OWNER.date?`Effective ${OWNER.date}`:'Private trial. The owner’s name and contact address will be added here before DarsNest opens to everyone.';
const PAGES={
privacy:`<h1>Privacy</h1><p class="dim">${SINCE}</p>
<p>DarsNest is run by ${WHO}. ${MAIL?`Questions: ${MAIL}.`:'Questions: ask the person who sent you the link.'}</p>
<h2>What is saved</h2><p>Your pantry, household size, food choices and allergies, meal plan, budget, notes and recipes are stored in your browser, on your own device. We do not receive them, and there are no accounts. The browser also keeps a copy of DarsNest’s own pages and pictures, so it opens without a connection.</p>
<h2>What others can see</h2><p>Our web host, GitHub Pages, receives your internet address and basic browser details when the app loads, as any website’s host does. We do not use ads or tracking, and we do not sell or share personal information. Because we do not track you, the app does not respond differently to “Do Not Track” signals.</p>
<h2>Links</h2><p>Recipe and photo links open other websites, which have their own privacy rules.</p>
<h2>Deleting your information</h2><p>Tap the people button at the top, then <b>Backup and delete</b>, then <b>Delete everything</b>. Clearing this site’s data in your browser does the same. A backup you saved stays wherever you put it until you delete it.</p>
<h2>If you email us</h2><p>We keep your message and address only to reply, and delete them if you ask.</p>
<h2>Children</h2><p>DarsNest is for adults planning meals for a household. It is not directed to children under 13.</p>
<h2>Changes</h2><p>We will post changes here with a new date, and show a notice in the app if a change is important.</p>`,
terms:`<h1>Terms of use</h1><p class="dim">${SINCE}</p><ol>
<li><b>Who we are.</b> DarsNest is run by ${WHO} and is for people 18 or older in the United States.</li>
<li><b>What it is.</b> DarsNest offers general meal planning ideas. It is not medical, nutrition or allergy advice. It is a beta, so some things may not work yet.</li>
<li><b>Allergies and food safety.</b> Allergen choices can miss things. You are responsible for reading labels, handling food safely and cooking it fully.</li>
<li><b>Estimates.</b> Prices, savings, cooking times and use-by dates are estimates and may be wrong.</li>
<li><b>Recipes and ratings.</b> Recipes are written in our own words, based on published recipes that we link to. Ratings belong to the original recipe on that site, on the date shown. We are not affiliated with or endorsed by those sites.</li>
<li><b>Chef Maya.</b> Maya’s answers are written ahead of time. Maya is not a person and not live AI.</li>
<li><b>Your use.</b> Use DarsNest for your own household. Don’t break it, attack it or copy it in bulk.</li>
<li><b>No guarantees.</b> DarsNest is provided “as is” and “as available”. To the extent the law allows, we make no warranties, including fitness for a particular purpose. Your saved kitchen could be lost, so keep a backup.</li>
<li><b>Limit on liability.</b> To the extent the law allows, ${WHO} is not liable for indirect or consequential losses from using DarsNest. Some states do not allow these limits, so they may not apply to you.</li>
<li><b>Changes.</b> We may change or stop DarsNest. We will ask you to agree again if these terms change in an important way.</li>
<li><b>Law.</b> Pennsylvania law applies, except where the law of your own state gives you rights that cannot be waived.</li></ol>`,
credits:`<h1>Credits</h1>
<h2>Recipes</h2><p>Each recipe names and links the published one it is based on. DarsNest is not affiliated with or endorsed by the sites we link to.</p>
<p>Own a recipe or photo you would like changed or removed? ${MAIL?`Email ${MAIL}`:'Tell the person who sent you the link'}, and we will act on it promptly.</p>
<h2>Pictures</h2><p>The source of each photo is on its recipe page. The salmon picture on the welcome screen was made with an AI image tool. It is an illustration, not a photo of the finished dish. Quick add photos are from Pexels.</p>
<h2>Icons and lettering</h2><p>Food icons: <a href="e/LICENSE.txt">Microsoft Fluent Emoji, MIT License</a>. Lettering: <a href="f/LICENSE-newsreader.txt">Newsreader</a> and <a href="f/LICENSE-hanken-grotesk.txt">Hanken Grotesk</a>, SIL Open Font License.</p>
<h2>Cooking temperatures</h2><p>From the government’s FoodSafety.gov charts.</p>`};
