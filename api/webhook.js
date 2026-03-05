import crypto from 'crypto';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;
const LINE_SECRET = process.env.LINE_SECRET;
const LINE_TOKEN = process.env.LINE_TOKEN;

// URLからソースを判定
function getSource(url) {
  if (url.includes('x.com') || url.includes('twitter.com')) return 'X (Twitter)';
  if (url.includes('note.com')) return 'note';
  if (url.includes('forbesjapan.com')) return 'Forbes Japan';
  if (url.includes('yahoo.co.jp')) return 'Yahoo! ニュース';
  if (url.includes('nikkei.com')) return '日経新聞';
  if (url.includes('diamond.jp')) return 'ダイヤモンド';
  try {
    return new URL(url).hostname;
  } catch {
    return 'Web';
  }
}

// URLからタイトルを生成
function getTitle(url) {
  if (url.includes('x.com')) {
    const match = url.match(/x\.com\/([^/]+)\/status/);
    if (match) return `@${match[1]} のポスト`;
  }
  if (url.includes('note.com')) {
    const match = url.match(/note\.com\/([^/]+)/);
    if (match) return `note: @${match[1]}`;
  }
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

// LINE署名検証
function verifySignature(body, signature) {
  const hash = crypto
    .createHmac('SHA256', LINE_SECRET)
    .update(body)
    .digest('base64');
  return hash === signature;
}

// LINEにメッセージ返信
async function replyToLine(replyToken, message) {
  await fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${LINE_TOKEN}`,
    },
    body: JSON.stringify({
      replyToken,
      messages: [{ type: 'text', text: message }],
    }),
  });
}

// Supabaseに記事を保存
async function saveArticle(url) {
  const baseUrl = url.split('?')[0];

  // 重複チェック
  const checkRes = await fetch(
    `${SUPABASE_URL}/rest/v1/articles?url=eq.${encodeURIComponent(url)}&select=id`,
    {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
      },
    }
  );
  const existing = await checkRes.json();
  if (existing.length > 0) {
    return { success: false, reason: 'duplicate' };
  }

  // 保存
  const res = await fetch(`${SUPABASE_URL}/rest/v1/articles`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      Prefer: 'return=representation',
    },
    body: JSON.stringify({
      url,
      title: getTitle(url),
      source: getSource(url),
      saved_at: new Date().toISOString().split('T')[0],
      memo: '',
      tag: '未読',
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    return { success: false, reason: err };
  }
  return { success: true };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(200).json({ status: 'ok' });
  }

  // 署名検証
  const signature = req.headers['x-line-signature'];
  const rawBody = JSON.stringify(req.body);
  if (!verifySignature(rawBody, signature)) {
    return res.status(401).json({ error: 'Invalid signature' });
  }

  const events = req.body.events || [];

  for (const event of events) {
    if (event.type !== 'message' || event.message.type !== 'text') continue;

    const text = event.message.text.trim();
    const replyToken = event.replyToken;

    // URLを抽出
    const urlMatch = text.match(/https?:\/\/\S+/);
    if (!urlMatch) {
      await replyToLine(replyToken, '⚠️ URLが見つかりませんでした。\nURLを含むメッセージを送ってください。');
      continue;
    }

    const url = urlMatch[0];
    const result = await saveArticle(url);

    if (result.success) {
      const title = getTitle(url);
      await replyToLine(replyToken, `✅ 保存しました！\n\n📰 ${title}\n\nライブラリで確認できます。`);
    } else if (result.reason === 'duplicate') {
      await replyToLine(replyToken, '⚠️ このURLはすでに登録されています。');
    } else {
      await replyToLine(replyToken, '❌ 保存に失敗しました。もう一度試してください。');
    }
  }

  return res.status(200).json({ status: 'ok' });
}
