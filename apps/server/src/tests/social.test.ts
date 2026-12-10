import { afterAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const sendEmail = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock('../shared/lib/email.js', () => ({
  emailService: { send: sendEmail },
  buildFriendInviteEmail: vi.fn(() => ({
    subject: 'Friend invite',
    text: 'Friend invite',
    html: '<p>Friend invite</p>',
  })),
}));

import { createApp } from '../app/create-app.js';
import { prisma } from '../shared/lib/prisma.js';

interface ApiBody<T = Record<string, unknown>> {
  success: boolean;
  data: T;
  error?: { code: string; message: string };
}

function body<T = Record<string, unknown>>(res: { body: unknown }): ApiBody<T> {
  return res.body as ApiBody<T>;
}

const app = createApp();
const suffix = `${String(Date.now())}${Math.random().toString(36).slice(2, 7)}`;
const inviteSenderEmail = `social_inviter_${suffix}@example.com`;
const inviteRecipientEmail = `social_invitee_${suffix}@example.com`;
const chatSenderEmail = `social_sender_${suffix}@example.com`;
const chatRecipientEmail = `social_recipient_${suffix}@example.com`;
const thirdEmail = `social_third_${suffix}@example.com`;
const credentials = 'Test123456!';

async function register(email: string, username: string) {
  const response = await request(app).post('/api/v1/auth/register').send({
    collegeName: 'Test College',
    stream: 'CSE',
    email,
    username,
    password: credentials,
  });
  expect(response.status).toBe(201);
  return body<{ accessToken: string; user: { id: string } }>(response).data;
}

describe('social email invites and messages', () => {
  afterAll(async () => {
    await prisma.user.deleteMany({
      where: {
        email: {
          in: [
            inviteSenderEmail,
            inviteRecipientEmail,
            chatSenderEmail,
            chatRecipientEmail,
            thirdEmail,
          ],
        },
      },
    });
  });

  it('uses the same response for registered and unregistered email invites', async () => {
    const sender = await register(inviteSenderEmail, `inviter_${suffix.slice(-8)}`);
    const recipient = await register(inviteRecipientEmail, `invitee_${suffix.slice(-8)}`);

    const existing = await request(app)
      .post('/api/v1/social/invites')
      .set('Authorization', `Bearer ${sender.accessToken}`)
      .send({ email: inviteRecipientEmail.toUpperCase() });
    const unregistered = await request(app)
      .post('/api/v1/social/invites')
      .set('Authorization', `Bearer ${sender.accessToken}`)
      .send({ email: `new_${suffix}@example.com` });

    expect(existing.status).toBe(202);
    expect(unregistered.status).toBe(202);
    expect(body(existing).data).toEqual(body(unregistered).data);
    expect(body(existing).success).toBe(true);
    expect(body(unregistered).success).toBe(true);
    expect(existing.body).not.toHaveProperty('data.user');
    expect(sendEmail).toHaveBeenCalledTimes(1);

    const requests = await request(app)
      .get('/api/v1/social/requests')
      .set('Authorization', `Bearer ${recipient.accessToken}`);
    expect(requests.status).toBe(200);
    const received = body<{ requests: Array<{ sender: { id: string } }> }>(requests).data.requests;
    expect(received.some((item) => item.sender.id === sender.user.id)).toBe(true);
  });

  it('permits chat only after acceptance and exposes sent messages to the friend', async () => {
    const sender = await register(chatSenderEmail, `sender_${suffix.slice(-8)}`);
    const recipient = await register(chatRecipientEmail, `recipient_${suffix.slice(-8)}`);
    const third = await register(thirdEmail, `third_${suffix.slice(-8)}`);

    const forbiddenHistory = await request(app)
      .get(`/api/v1/social/messages/${recipient.user.id}`)
      .set('Authorization', `Bearer ${sender.accessToken}`);
    expect(forbiddenHistory.status).toBe(403);
    const forbiddenRead = await request(app)
      .post(`/api/v1/social/messages/${recipient.user.id}/read`)
      .set('Authorization', `Bearer ${sender.accessToken}`);
    expect(forbiddenRead.status).toBe(403);

    const sentRequest = await request(app)
      .post(`/api/v1/social/requests/${recipient.user.id}`)
      .set('Authorization', `Bearer ${sender.accessToken}`);
    expect(sentRequest.status).toBe(201);

    const incoming = await request(app)
      .get('/api/v1/social/requests')
      .set('Authorization', `Bearer ${recipient.accessToken}`);
    const requestId = body<{ requests: Array<{ id: string }> }>(incoming).data.requests[0]?.id;
    if (!requestId) throw new Error('Expected to receive a friend request');

    const accepted = await request(app)
      .post(`/api/v1/social/requests/${requestId}/accept`)
      .set('Authorization', `Bearer ${recipient.accessToken}`);
    expect(accepted.status).toBe(200);

    const sent = await request(app)
      .post(`/api/v1/social/messages/${recipient.user.id}`)
      .set('Authorization', `Bearer ${sender.accessToken}`)
      .send({ body: 'Hello there!' });
    expect(sent.status).toBe(201);
    expect(body<{ message: { body: string } }>(sent).data.message.body).toBe('Hello there!');

    const history = await request(app)
      .get(`/api/v1/social/messages/${sender.user.id}`)
      .set('Authorization', `Bearer ${recipient.accessToken}`);
    expect(body<{ messages: Array<{ body: string }> }>(history).data.messages).toEqual([
      expect.objectContaining({ body: 'Hello there!' }),
    ]);

    const forbiddenSend = await request(app)
      .post(`/api/v1/social/messages/${sender.user.id}`)
      .set('Authorization', `Bearer ${third.accessToken}`)
      .send({ body: 'Should not get through' });
    expect(forbiddenSend.status).toBe(403);
  });
});
