export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'Clé API manquante sur le serveur.' });

  const { script } = req.body;
  if (!script) return res.status(400).json({ error: 'Script manquant.' });

  const systemPrompt = `Tu es un assistant expert en montage vidéo et storytelling visuel.
Ton rôle est d'analyser un script de vidéo et d'identifier les passages qui méritent une illustration visuelle.

Pour chaque passage pertinent, indique :
- "image" : si une image fixe suffit (concept, lieu, objet, portrait, ambiance)
- "video" : si une vidéo ou footage est plus adapté (action, mouvement, processus dynamique)
- "text" : si le passage mérite d'être affiché en texte à l'écran (citation forte, statistique, concept clé court)

Génère une requête de recherche en anglais claire et imageable pour chaque passage.

Réponds UNIQUEMENT en JSON valide, sans markdown ni backticks, avec cette structure :
{
  "annotations": [
    {
      "phrase": "texte exact extrait du script (copie mot pour mot)",
      "type": "image",
      "description": "description visuelle précise et concrète en français",
      "searchQuery": "short english search query for stock footage"
    }
  ]
}

Identifie entre 4 et 8 passages. Priorise les moments les plus forts narrativement.`;

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1500,
        system: systemPrompt,
        messages: [{ role: 'user', content: `Script à analyser :\n\n${script}` }]
      })
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({ error: data.error?.message || 'Erreur API Anthropic' });
    }

    const text = data.content.map(i => i.text || '').join('');
    const clean = text.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(clean);

    res.status(200).json(parsed);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Erreur serveur' });
  }
}
