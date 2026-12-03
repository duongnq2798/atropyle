import { defineMessages } from '@/i18n/core';

/**
 * `~` is a space where a line must not break; glue() turns it into U+00A0, as in proof.messages.ts. Vietnamese writes
 * the syllables of one word with spaces between them ("cảnh báo", "người thừa kế"), so a heading, a button or a short
 * label could break inside a word; vi-compounds-showcase.test.ts holds them. "X Layer" is one name in both languages.
 */
const glue = (s: string): string => s.replaceAll('~', '\u00A0');

export const messages = defineMessages(
  {
    navCreate: 'Create',
    navMe: 'My vaults',
    navProof: 'Proof',
    navStatus: 'Status',
    navDevelopers: 'Developers',
    navLabel: 'Main',
    footerNav: 'Site',
    settings: 'Settings',
    notFoundTitle: 'Page not found',
    notFoundBody: 'There is no page at this link:',
    notFoundHint: 'Check the link for a typo, or start again from the home page.',
    goHome: 'Go to the home page',
    footer: 'Atropyle is new and not audited. Try a Drill (a rehearsal) or a small amount first.',
    knownLimits: 'Known limits',
    forHeirs: 'For heirs and guardians',
    noTrackers: 'No trackers · No cookies',
    proofLine: 'The rules are {rules}. No one can change them, not even us · Not audited · {limits}',
    proofLineShort: 'The rules are {rules} · {limits}',
    proofRules: glue('locked on X~Layer'),
    proofRulesShort: 'locked',
    proofLimits: 'Limits',
    proofLimitsShort: 'Not audited',
    proofLineLabel: 'Proof of the rules',
    loadFailed: 'Part of this page did not load. Check your connection and press again, or reload the page.',
    reload: 'Reload the page',
  },
  {
    navCreate: 'Tạo vault',
    navMe: 'Vault của tôi',
    navProof: glue('Chứng~minh'),
    navStatus: glue('Trạng~thái'),
    navDevelopers: glue('Nhà~phát~triển'),
    navLabel: 'Điều hướng chính',
    footerNav: 'Liên kết',
    settings: glue('Cài~đặt'),
    notFoundTitle: glue('Không tìm~thấy trang'),
    notFoundBody: 'Không có trang nào ở link này:',
    notFoundHint: 'Hãy kiểm tra link có gõ sai không, hoặc bắt đầu lại từ trang chủ.',
    goHome: glue('Về trang~chủ'),
    footer: 'Atropyle còn mới, chưa được kiểm toán. Hãy thử Drill (bản diễn tập) hoặc số tiền nhỏ trước.',
    knownLimits: glue('Giới~hạn đã biết'),
    forHeirs: glue('Cho người~thừa~kế và người~giám~hộ'),
    noTrackers: 'Không tracker · Không cookie',
    proofLine: glue('Luật {rules}. Không ai sửa được, kể cả chúng~tôi · Chưa kiểm~toán · {limits}'),
    proofLineShort: 'Luật {rules} · {limits}',
    proofRules: glue('đã khoá trên X~Layer'),
    proofRulesShort: 'đã khoá',
    proofLimits: glue('Giới~hạn'),
    proofLimitsShort: glue('Chưa kiểm~toán'),
    proofLineLabel: glue('Bằng~chứng về luật'),
    loadFailed: 'Một phần của trang này chưa tải được. Hãy kiểm tra kết nối mạng rồi bấm lại, hoặc tải lại trang.',
    reload: 'Tải lại trang',
  },
);
