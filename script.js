// Frise chronologique — version 2.0
const $ = id => document.getElementById(id);
const CLE = "friseChronologique", JOUR = 86400000, AN = 365.2425;
const workspace = $("workspace");
workspace.innerHTML = '<div id="traits"></div><div id="axe"></div><div class="graduations"></div><div id="evenements"></div>';
const graduations = workspace.querySelector(".graduations");

let evenements = [], passe = [], futur = [], idModifie = null;
let ppj = 0.1, offsetX = 0, offsetY = 0; // ppj = pixels par jour

// ---------- Dates ----------
// Une année négative veut dire « avant J.-C. » (-44 = 44 av. J.-C.)
function enJours(j, m, a) {
    const d = new Date(0);
    d.setUTCFullYear(a < 0 ? a + 1 : a, m - 1, j);
    return Math.round(d.getTime() / JOUR);
}
function dateValide(j, m, a) {
    if (!Number.isInteger(a) || a === 0 || Math.abs(a) > 100000) return false;
    return new Date(enJours(j, m, a) * JOUR).getUTCDate() === j;
}
const texteDate = (j, m, a) => `${j}/${m}/${a < 0 ? -a + " av. J.-C." : a}`;
const debutDe = e => enJours(e.jourDebut, e.moisDebut, e.anneeDebut);
const finDe = e => enJours(e.jourFin, e.moisFin, e.anneeFin);

// ---------- Affichage ----------
function creer(classe, parent, styles) {
    const el = document.createElement("div");
    el.className = classe;
    Object.assign(el.style, styles);
    parent.appendChild(el);
    return el;
}

function dessiner() {
    const largeur = workspace.clientWidth;
    $("niveauZoom").textContent = (ppj < 0.001 ? "<1" : Math.round(ppj * 1000)) + "%";
    $("axe").style.top = 40 + offsetY + "px";
    graduations.style.top = 40 + offsetY + "px";
    dessinerGraduations(largeur);

    $("evenements").innerHTML = "";
    $("traits").innerHTML = "";
    const lignes = []; // bord droit occupé sur chaque ligne
    [...evenements].sort((a, b) => debutDe(a) - debutDe(b)).forEach(e => {
        const x = debutDe(e) * ppj;
        const l = Math.max((finDe(e) - debutDe(e)) * ppj, 140);
        let ligne = lignes.findIndex(bord => bord + 8 <= x);
        if (ligne === -1) ligne = lignes.length;
        lignes[ligne] = x + l;

        const gauche = Math.max(x + offsetX, -20);
        const droite = Math.min(x + l + offsetX, largeur + 20);
        if (droite <= gauche) return;
        const haut = 90 + ligne * 76;

        creer("trait", $("traits"), {
            left: x + offsetX + "px", top: 40 + offsetY + "px",
            height: haut - 40 + "px", background: e.couleur
        });

        const bouton = document.createElement("button");
        bouton.className = "evenement";
        bouton.dataset.id = e.id;
        const [r, v, b] = [1, 3, 5].map(i => parseInt(e.couleur.slice(i, i + 2), 16));
        Object.assign(bouton.style, {
            left: gauche + "px", width: droite - gauche + "px", top: haut + offsetY + "px",
            background: e.couleur, color: r * 0.3 + v * 0.6 + b * 0.1 > 140 ? "black" : "white"
        });
        const debut = texteDate(e.jourDebut, e.moisDebut, e.anneeDebut);
        const fin = texteDate(e.jourFin, e.moisFin, e.anneeFin);
        creer("titreEvenement", bouton).textContent = e.titre;
        creer("dateEvenement", bouton).textContent = debut === fin ? debut : debut + " → " + fin;
        bouton.title = e.titre + " : " + debut + " → " + fin;
        bouton.addEventListener("click", ev => { if (ev.detail === 0) ouvrirModification(e.id); }); // clavier
        $("evenements").appendChild(bouton);
    });
}

function dessinerGraduations(largeur) {
    graduations.innerHTML = "";
    const annee = x => Math.max(-100000, Math.min(100000,
        1970 + (x - offsetX) / ppj / AN));
    const tick = (jours, texte) =>
        creer("graduation", graduations, { left: jours * ppj + offsetX + "px" })
            .appendChild(document.createElement("span")).textContent = texte;
    const debut = Math.floor(annee(-100)), fin = Math.ceil(annee(largeur + 100));

    if (ppj * 30 >= 75) { // zoom fort : on affiche les mois
        for (let a = debut; a <= fin; a++) {
            for (let m = 1; m <= 12; m++) {
                const h = a <= 0 ? a - 1 : a;
                const j = enJours(1, m, h), x = j * ppj + offsetX;
                if (x > -100 && x < largeur + 100) tick(j, `${m}/${h < 0 ? -h + " av. J.-C." : h}`);
            }
        }
        return;
    }
    const pas = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000]
        .find(p => p * AN * ppj >= 100) || 100000;
    for (let n = Math.ceil(debut / pas) * pas; n <= fin; n += pas) {
        const h = n || 1; // il n'y a pas d'année 0
        tick(enJours(1, 1, h), h < 0 ? -h + " av. J.-C." : h);
    }
}

// ---------- Zoom ----------
function zoomer(facteur, x = workspace.clientWidth / 2) {
    const nouveau = Math.max(0.0005, Math.min(20, ppj * facteur));
    offsetX = x - (x - offsetX) * nouveau / ppj; // le point visé ne bouge pas
    ppj = nouveau;
    dessiner();
}
function toutVoir() {
    const l = workspace.clientWidth;
    let min = enJours(1, 1, 1900), max = enJours(1, 1, 2030);
    if (evenements.length) {
        min = Math.min(...evenements.map(debutDe));
        max = Math.max(...evenements.map(finDe));
    }
    ppj = Math.max(0.0005, Math.min(20, Math.max(l - 200, 100) / Math.max(max - min, 365)));
    offsetX = 30 - min * ppj;
    offsetY = 0;
    dessiner();
}
$("zoomPlus").onclick = () => zoomer(1.4);
$("zoomMoins").onclick = () => zoomer(1 / 1.4);
workspace.addEventListener("wheel", e => {
    e.preventDefault();
    zoomer(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - workspace.getBoundingClientRect().left);
}, { passive: false });

const boutonVue = document.createElement("button");
boutonVue.textContent = "Tout voir";
boutonVue.onclick = toutVoir;
document.querySelector("header").appendChild(boutonVue);

// ---------- Déplacement à la souris et au doigt, pincement ----------
const doigts = new Map();
let bouge = 0, idTouche = null;
workspace.addEventListener("pointerdown", e => {
    if (!doigts.size) {
        bouge = 0;
        idTouche = e.target.closest(".evenement")?.dataset.id;
    }
    doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    workspace.setPointerCapture(e.pointerId);
});
workspace.addEventListener("pointermove", e => {
    const p = doigts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    const autre = [...doigts.entries()].find(([id]) => id !== e.pointerId)?.[1];
    bouge += Math.abs(dx) + Math.abs(dy);
    doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (autre) {
        bouge += 10;
        const avant = Math.hypot(p.x - autre.x, p.y - autre.y);
        const apres = Math.hypot(e.clientX - autre.x, e.clientY - autre.y);
        const milieu = (e.clientX + autre.x) / 2 - workspace.getBoundingClientRect().left;
        if (avant > 0) zoomer(apres / avant, milieu);
    } else {
        offsetX += dx;
        offsetY = Math.min(0, offsetY + dy);
        dessiner();
    }
});
function lacher(e) {
    if (!doigts.delete(e.pointerId)) return;
    if (e.type === "pointerup" && !doigts.size && bouge < 8 && idTouche) ouvrirModification(Number(idTouche));
}
workspace.addEventListener("pointerup", lacher);
workspace.addEventListener("pointercancel", lacher);

// ---------- Formulaires ----------
const champs = ["jourDebut", "moisDebut", "anneeDebut", "jourFin", "moisFin", "anneeFin"];
const nomModif = n => "modifier" + n[0].toUpperCase() + n.slice(1);
const afficher = (id, oui) => $(id).style.display = oui ? "flex" : "none";

function lire(nom) {
    const e = { titre: $(nom("titre")).value.trim(), couleur: $(nom("couleur")).value };
    champs.forEach(c => e[c] = $(nom(c)).value === "" ? NaN : Number($(nom(c)).value));
    // Date de fin laissée vide : événement d'un seul jour
    if (isNaN(e.jourFin) && isNaN(e.anneeFin)) {
        Object.assign(e, { jourFin: e.jourDebut, moisFin: e.moisDebut, anneeFin: e.anneeDebut });
    }
    if (!e.titre) return alert("Merci d'indiquer un titre.");
    if (!dateValide(e.jourDebut, e.moisDebut, e.anneeDebut) || !dateValide(e.jourFin, e.moisFin, e.anneeFin)) {
        return alert("Date incomplète ou impossible (l'année 0 n'existe pas).");
    }
    if (finDe(e) < debutDe(e)) return alert("La date de fin doit être après la date de début.");
    return e;
}

// Toute modification passe par ici, ce qui permet d'annuler et de refaire
function changer(liste) {
    passe.push(evenements);
    futur = [];
    evenements = liste;
    dessiner();
}

$("nouvelElement").onclick = () => afficher("modalNouvelElement", true);
$("annulerNouvelElement").onclick = () => afficher("modalNouvelElement", false);
$("creerNouvelElement").onclick = () => {
    const e = lire(n => n);
    if (!e) return;
    e.id = Math.max(0, ...evenements.map(x => x.id)) + 1;
    changer([...evenements, e]);
    ["titre", "jourDebut", "anneeDebut", "jourFin", "anneeFin"].forEach(c => $(c).value = "");
    afficher("modalNouvelElement", false);
    offsetX = workspace.clientWidth / 2 - debutDe(e) * ppj;
    offsetY = 0;
    dessiner();
};

function ouvrirModification(id) {
    const e = evenements.find(x => x.id === id);
    if (!e) return;
    idModifie = id;
    ["titre", "couleur", ...champs].forEach(c => $(nomModif(c)).value = e[c]);
    afficher("modalModifierEvenement", true);
}
$("annulerModification").onclick = () => afficher("modalModifierEvenement", false);
$("confirmerModification").onclick = () => {
    const e = lire(nomModif);
    if (!e) return;
    changer(evenements.map(x => x.id === idModifie ? { ...e, id: idModifie } : x));
    afficher("modalModifierEvenement", false);
};
$("supprimerEvenement").onclick = () => {
    changer(evenements.filter(x => x.id !== idModifie));
    afficher("modalModifierEvenement", false);
};

// ---------- Annuler / refaire ----------
function voyager(source, cible) {
    if (!source.length) return;
    cible.push(evenements);
    evenements = source.pop();
    dessiner();
}
$("annuler").onclick = () => voyager(passe, futur);
$("refaire").onclick = () => voyager(futur, passe);

// ---------- Sauvegarde et rechargement ----------
let enregistre = "[]";
$("sauvegarder").onclick = () => afficher("modalSauvegarder", true);
$("annulerSauvegarder").onclick = () => afficher("modalSauvegarder", false);
$("confirmerSauvegarder").onclick = () => {
    afficher("modalSauvegarder", false);
    try {
        const texte = JSON.stringify(evenements);
        localStorage.setItem(CLE, texte);
        enregistre = texte;
        alert("La frise a été sauvegardée !");
    } catch (err) {
        alert("La sauvegarde a échoué : le navigateur bloque le stockage.");
    }
};
window.addEventListener("beforeunload", e => {
    if (JSON.stringify(evenements) !== enregistre) {
        e.preventDefault();
        e.returnValue = "";
    }
});

try {
    const lu = JSON.parse(localStorage.getItem(CLE)) || [];
    evenements = lu.map((e, i) => ({ ...e, id: i + 1 }));
    enregistre = JSON.stringify(evenements);
} catch (err) {
    alert("Impossible de relire la frise sauvegardée.");
}
window.addEventListener("resize", dessiner);
toutVoir();