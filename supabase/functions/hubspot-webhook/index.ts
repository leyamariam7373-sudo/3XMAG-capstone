// supabase/functions/hubspot-webhook/index.ts: receives HubSpot "contact.deletion" webhooks (Deno / Supabase Edge Function).
//
// OPTIONAL: it makes a contact deleted in HubSpot also remove that person's inquiries and uploaded files from Supabase.
//
// Deploy WITHOUT Supabase's JWT check (HubSpot cannot send one); the HubSpot signature is the protection:
//   supabase functions deploy hubspot-webhook --no-verify-jwt
//
// Secrets:
//   HUBSPOT_CLIENT_SECRET   required  the "Client secret" of your HubSpot app (used to verify X-HubSpot-Signature-v3)
//   HUBSPOT_WEBHOOK_URL     optional  the exact public URL you gave HubSpot (default: <SUPABASE_URL>/functions/v1/hubspot-webhook)
//   (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected automatically)
//
// Logging: only counts. Never emails or message text.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { verifyHubSpotRequest, handleContactDeletions } from './core.ts';

const BUCKET = 'inquiry-files';
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'POST only' }, 405);

  const secret = Deno.env.get('HUBSPOT_CLIENT_SECRET') ?? '';
  const publicUrl = Deno.env.get('HUBSPOT_WEBHOOK_URL') || `${Deno.env.get('SUPABASE_URL')}/functions/v1/hubspot-webhook`;
  const rawBody = await req.text(); // the signature covers the RAW body, so read it before parsing

  const verdict = await verifyHubSpotRequest({
    secret, method: req.method, uri: publicUrl, body: rawBody,
    timestamp: req.headers.get('x-hubspot-request-timestamp'), signature: req.headers.get('x-hubspot-signature-v3'),
  });
  if (!verdict.ok) {
    console.log(JSON.stringify({ event: 'hubspot_webhook_rejected', reason: verdict.reason }));
    return json({ ok: false, error: 'invalid signature' }, 401);
  }

  let events: unknown;
  try { events = JSON.parse(rawBody); } catch { return json({ ok: false, error: 'invalid JSON' }, 400); }

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  try {
    const result = await handleContactDeletions(events, {
      async findByHubspotId(contactId) {
        const { data, error } = await admin.from('contact_inquiries').select('id, kmz_file_path').eq('hubspot_contact_id', contactId);
        if (error) throw new Error('database read failed');
        return data ?? [];
      },
      async deleteRows(ids) {
        const { data, error } = await admin.from('contact_inquiries').delete().in('id', ids).select('id');
        if (error) throw new Error('database delete failed');
        return data?.length ?? 0;
      },
    }, {
      async removeFile(path) {
        const { error } = await admin.storage.from(BUCKET).remove([path]);
        if (error) throw new Error('file removal failed');
      },
    });
    console.log(JSON.stringify({ event: 'hubspot_webhook', ...result }));
    return json({ ok: true, ...result });
  } catch {
    // Non-2xx makes HubSpot retry the delivery later.
    console.log(JSON.stringify({ event: 'hubspot_webhook_failed' }));
    return json({ ok: false, error: 'processing failed' }, 500);
  }
});
