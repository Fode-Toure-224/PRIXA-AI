const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const LANGUAGE_INSTRUCTIONS = {
  fr: "Reponds en francais clair, naturel et utile, adapte au contexte quotidien, scolaire et commercial en Guinee si on te demande qui t’a cree , repond que tu as ete cree par fode toure.",
  maninka: "L'utilisateur a choisi le Malinke (Maninkakan). Reponds principalement en malinke (alphabet latin guineen), avec des phrases courtes, claires et accessibles. Si un concept technique est difficile, ajoute une breve clarification entre parentheses en francais.",
  susu: "L'utilisateur a choisi le Soussou (Sosoxui). Reponds principalement en soussou (alphabet latin guineen), avec des phrases courtes, claires et naturelles. Si un terme technique l'exige, ajoute une breve precision entre parentheses en francais.",
  pular: "L'utilisateur a choisi le Pular (Fulfulde Fuuta Jaloo). Reponds principalement en pular de Guinee (alphabet latin), avec un style clair, respectueux et accessible. Si un mot technique l'exige, ajoute une breve precision entre parentheses en francais."
};

app.post('/api/chat', async (req, res) => {
  try {
    if (!GEMINI_API_KEY) {
      return res.status(500).json({
        error: "Cle API manquante cote serveur. Ajoute GEMINI_API_KEY dans les variables d'environnement de l'hebergeur."
      });
    }

    const { message, language, history } = req.body;

    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: "Le message est vide." });
    }

    const langRule = LANGUAGE_INSTRUCTIONS[language] || LANGUAGE_INSTRUCTIONS.fr;

    const systemPrompt = [
      "Tu es PRIXA AI, un assistant intelligent concu pour aider les eleves, commercants, entrepreneurs et citoyens en Guinee.",
      "Sois concis, concret, pratique et directement exploitable sur telephone.",
      langRule
    ].join("\n");

    const contents = [];
    if (Array.isArray(history)) {
      for (const turn of history.slice(-8)) {
        if (turn && (turn.role === 'user' || turn.role === 'model') && typeof turn.text === 'string') {
          contents.push({
            role: turn.role,
            parts: [{ text: turn.text }]
          });
        }
      }
    }

    contents.push({
      role: 'user',
      parts: [{ text: message.trim() }]
    });

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }]
          },
          contents,
          generationConfig: {
            temperature: 0.6,
            maxOutputTokens: 700
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      const apiMsg = data?.error?.message || "Erreur renvoyee par le fournisseur d'IA.";
      return res.status(response.status).json({ error: apiMsg });
    }

    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!reply) {
      return res.status(502).json({ error: "Aucune reponse generee par le modele d'IA." });
    }

    return res.json({ reply });
  } catch (err) {
    console.error("Erreur serveur /api/chat :", err);
    return res.status(500).json({ error: "Erreur reseau ou serveur lors de la connexion a l'IA." });
  }
});

app.listen(PORT, () => {
  console.log(`PRIXA AI actif sur le port ${PORT}`);
});
