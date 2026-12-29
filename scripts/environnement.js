// Crée src/environments/environment.ts à partir des variables SUPABASE_URL et SUPABASE_KEY
// (hébergement : le fichier n'est pas dans le dépôt). En local, sans ces variables, le fichier existant est gardé.
const fs = require("fs");
const path = require("path");

const fichier = path.join(__dirname, "..", "src", "environments", "environment.ts");
const url = process.env.SUPABASE_URL;
const cle = process.env.SUPABASE_KEY;

if (!url || !cle) {
	if (fs.existsSync(fichier)) {
		console.log("SUPABASE_URL / SUPABASE_KEY absentes : " + fichier + " existant conservé.");
		process.exit(0);
	}
	console.error("Variables SUPABASE_URL et SUPABASE_KEY manquantes, et pas de " + fichier + ".");
	process.exit(1);
}

fs.mkdirSync(path.dirname(fichier), {recursive: true});
fs.writeFileSync(fichier, "export const environment = {supabaseUrl: " + JSON.stringify(url) + ", supabaseKey: " + JSON.stringify(cle) + "};\n");
console.log(fichier + " créé depuis les variables d'environnement.");
