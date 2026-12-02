import test from 'node:test';
import assert from 'node:assert/strict';
import { projectFromInquiry, categoryForIndustry, inquiryLabel, inquiryMark, methodForWork } from './projectFromInquiry.js';

const CATEGORIES = [
  { id: 'cat_collaboration', name: 'Cross-sector & Research' },
  { id: 'cat_defense', name: 'Defence' },
  { id: 'cat_environmental', name: 'Environmental Monitoring' },
  { id: 'cat_mining', name: 'Mining & Energy' },
];
const INQUIRY = {
  id: '8bce334e-7056-4910-8a61-fa952e8ec123', created_at: '2026-12-01T00:31:00.730468+00:00', industry: 'Environmental monitoring',
  project_type: 'Wetland survey', project_location: 'Mer Bleue, Ottawa', timeline: 'Within 3 months',
  // none of these may ever reach the project
  name: 'Private Person', email: 'private@example.com', phone: '555-0100', notes: 'Our confidential plan', organization: 'Secret Client Inc.',
};

test('a project started from an inquiry takes the place, the kind of work and the industry', () => {
  const p = projectFromInquiry(INQUIRY, CATEGORIES, 'admin@example.com');
  assert.equal(p.title, 'Mer Bleue, Ottawa: Wetland survey');
  assert.equal(p.location, 'Mer Bleue, Ottawa');
  assert.equal(p.category_id, 'cat_environmental');
  assert.equal(p.claim_owner, 'admin@example.com');
  assert.match(p.source_reference, /^Inquiry 8bce334e, received 2026-12-01$/);
});

test('it is a draft, off the map, and has no approvals', () => {
  const p = projectFromInquiry(INQUIRY, CATEGORIES);
  assert.notEqual(p.state, 'active');
  assert.ok(!p.show_on_map);
  assert.ok(!p.approved_on && !p.location_approved_on && !p.media_approved_on);
});

test('PRIVACY: nothing personal and not the organisation name is copied anywhere into the project', () => {
  const text = JSON.stringify(projectFromInquiry(INQUIRY, CATEGORIES, ''));
  for (const secret of ['Private Person', 'private@example.com', '555-0100', 'Our confidential plan', 'Secret Client']) {
    assert.ok(!text.includes(secret), `${secret} must not appear`);
  }
});

test('the industry picks the matching category; an unknown industry keeps the default', () => {
  assert.equal(categoryForIndustry('Mining and Energy', CATEGORIES), 'cat_mining');
  assert.equal(categoryForIndustry('Defence', CATEGORIES), 'cat_defense');
  assert.equal(categoryForIndustry('Education and Research', CATEGORIES), 'cat_collaboration');
  assert.equal(categoryForIndustry('Something else', CATEGORIES), undefined);
  assert.equal(projectFromInquiry({ ...INQUIRY, industry: 'Something else' }, CATEGORIES).category_id, 'cat_mining');
});

test('the list label never shows who sent it, and the mark ties a project back to its inquiry', () => {
  const label = inquiryLabel(INQUIRY);
  assert.equal(label.title, 'Mer Bleue, Ottawa');
  assert.ok(!JSON.stringify(label).includes('private@example.com'));
  assert.equal(inquiryMark(INQUIRY), 'Inquiry 8bce334e');
  assert.equal(inquiryLabel({}).title, 'Inquiry without a location');
});

test('the first summary sentence and the survey method are filled in', () => {
  const p = projectFromInquiry(INQUIRY, CATEGORIES, '');
  assert.equal(p.public_summary, 'Mer Bleue, Ottawa \u2014 Wetland survey.');
  assert.equal(p.method, 'UAV magnetometry');
  assert.equal(methodForWork('Ground magnetic survey'), 'Ground magnetometry');
  assert.equal(methodForWork('Gravity mapping'), 'Gravity surveying');
  assert.equal(methodForWork('AMT depth profile'), 'Audio-magnetotellurics (AMT)');
  assert.equal(methodForWork('Anything else'), undefined);
  // with only one of place and kind there is no half sentence
  assert.equal(projectFromInquiry({ ...INQUIRY, project_type: '' }, CATEGORIES).public_summary, '');
});
