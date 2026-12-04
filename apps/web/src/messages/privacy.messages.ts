import { defineMessages } from '@/i18n/core';

/**
 * `~` is a space where a line must not break; glue() turns it into U+00A0, as in proof.messages.ts. Vietnamese writes
 * the syllables of one word with spaces between them ("cảnh báo", "người thừa kế"), so a heading, a button or a short
 * label could break inside a word; vi-compounds-showcase.test.ts holds them. "X Layer" is one name in both languages.
 */
const glue = (s: string): string => s.replaceAll('~', '\u00A0');

export const messages = defineMessages(
  {
    stamp: 'What we keep, and where',
    title: 'Privacy',
    lead: 'Atropyle is built to know as little about you as possible. This is everything it keeps, and where.',
    siteTitle: 'This website',
    site1: 'No cookies, no analytics, no trackers, and no fonts or scripts from other companies.',
    site2: 'Your language, theme and settings stay in this browser’s storage, on your device only.',
    site3: glue(
      'Pages read the blockchain through public X~Layer nodes. Like any website, those nodes see your IP address and which vaults are read.',
    ),
    walletTitle: 'Your wallet',
    wallet1:
      'Connecting a wallet shares only its public address with this page. Atropyle never asks for, sees or stores a private key or seed phrase.',
    wallet2: 'Every transaction is shown to you first and signed in your own wallet.',
    emailTitle: 'Email alerts, on the hosted site only',
    email1:
      'If you sign up, we keep your email address, the vault, your role, your language, whether you confirmed, and when.',
    email2: 'The links in our emails carry codes. We keep only a hash of each code, never the code itself.',
    email3: 'A sign-up you do not confirm within 48 hours is deleted.',
    email4:
      'To stop abuse we keep a keyed hash of your IP address or email address for 24 hours, never the address itself.',
    email5: 'The data is stored with Supabase in Southeast Asia (Singapore), and the emails are sent through Resend.',
    email6:
      'Every email has a link to stop alerts. Stopping deletes your sign-up, with the record of which alerts were sent.',
    meTitle: 'Your vault list',
    me1: 'My vaults finds your vaults by reading the chain with your public address, through the same public nodes. It never asks the Atropyle backend.',
    onchainTitle: glue('The copy on X~Layer'),
    onchain1: glue(
      'The copy of this site served from X~Layer has no backend at all: no email alerts, no index, and no server of ours that sees you.',
    ),
    contactTitle: 'Questions',
    contact1: 'Open an issue on GitHub. Do not post a private key, a seed phrase or an email address there.',
    contactLink: 'Atropyle on GitHub',
  },
  {
    stamp: glue('Chúng~tôi giữ gì, và ở đâu'),
    title: glue('Quyền riêng~tư'),
    lead: 'Atropyle được làm để biết về bạn ít nhất có thể. Đây là mọi thứ nó giữ, và giữ ở đâu.',
    siteTitle: 'Website này',
    site1: 'Không cookie, không analytics, không tracker, không font hay script của công ty khác.',
    site2: 'Ngôn ngữ, giao diện và cài đặt của bạn nằm trong bộ nhớ của trình duyệt này, chỉ trên thiết bị của bạn.',
    site3: glue(
      'Các trang đọc blockchain qua node X~Layer công khai. Như mọi website, các node đó thấy địa chỉ IP của bạn và vault nào được đọc.',
    ),
    walletTitle: 'Ví của bạn',
    wallet1:
      'Kết nối ví chỉ chia sẻ địa chỉ công khai của ví với trang này. Atropyle không bao giờ hỏi, thấy hay lưu private key hay seed phrase.',
    wallet2: 'Mọi giao dịch đều được cho bạn xem trước và được ký trong chính ví của bạn.',
    emailTitle: glue('Cảnh~báo email, chỉ trên site hosted'),
    email1:
      'Nếu bạn đăng ký, chúng tôi giữ địa chỉ email, vault, vai trò, ngôn ngữ của bạn, việc bạn đã xác nhận chưa, và thời điểm.',
    email2: 'Link trong email mang mã. Chúng tôi chỉ giữ hash của mỗi mã, không bao giờ giữ chính mã đó.',
    email3: 'Đăng ký không được xác nhận trong 48 giờ sẽ bị xoá.',
    email4:
      'Để chống lạm dụng, chúng tôi giữ một hash có khoá của địa chỉ IP hoặc email trong 24 giờ, không bao giờ giữ chính địa chỉ.',
    email5: 'Dữ liệu được lưu ở Supabase vùng Đông Nam Á (Singapore), và email được gửi qua Resend.',
    email6:
      'Mỗi email đều có link để ngừng cảnh báo. Ngừng thì đăng ký của bạn bị xoá, cùng bản ghi những cảnh báo đã gửi.',
    meTitle: glue('Danh~sách vault của bạn'),
    me1: 'Trang Vault của tôi tìm vault của bạn bằng cách đọc chain với địa chỉ công khai của bạn, qua cùng các node công khai. Nó không bao giờ hỏi backend của Atropyle.',
    onchainTitle: glue('Bản trên X~Layer'),
    onchain1: glue(
      'Bản site được phục vụ từ X~Layer không có backend nào: không cảnh báo email, không chỉ mục, và không máy chủ nào của chúng tôi thấy bạn.',
    ),
    contactTitle: glue('Câu~hỏi'),
    contact1: 'Hãy mở một issue trên GitHub. Đừng đăng private key, seed phrase hay địa chỉ email ở đó.',
    contactLink: 'Atropyle trên GitHub',
  },
  {
    stamp: '我们保存什么，保存在哪里',
    title: '隐私',
    lead: 'Atropyle 的设计原则是尽可能少地了解你。以下是它保存的全部内容，以及保存的位置。',
    siteTitle: '本网站',
    site1: '没有 Cookie，没有分析工具，没有跟踪器，也不加载其他公司的字体或脚本。',
    site2: '你的语言、主题和设置保存在本浏览器的存储中，只在你的设备上。',
    site3: '页面通过公开的 X Layer 节点读取区块链。和任何网站一样，这些节点能看到你的 IP 地址，以及读取了哪些金库。',
    walletTitle: '你的钱包',
    wallet1: '连接钱包时，本页面只会得到钱包的公开地址。Atropyle 从不索要、查看或保存私钥或助记词。',
    wallet2: '每一笔交易都会先展示给你，并在你自己的钱包中签名。',
    emailTitle: '邮件提醒，仅限托管版网站',
    email1: '如果你订阅，我们会保存你的邮箱地址、金库、你的角色、你的语言、你是否已确认，以及确认时间。',
    email2: '邮件里的链接带有代码。我们只保存每段代码的哈希值，从不保存代码本身。',
    email3: '48 小时内未确认的订阅会被删除。',
    email4: '为防止滥用，我们会将你的 IP 地址或邮箱地址的带密钥哈希保存 24 小时，从不保存地址本身。',
    email5: '数据存储在 Supabase 的东南亚（新加坡）区域，邮件通过 Resend 发送。',
    email6: '每封邮件都有停止提醒的链接。停止后，你的订阅会被删除，已发送提醒的记录也一并删除。',
    meTitle: '你的金库列表',
    me1: '“我的金库”用你的公开地址读取区块链来查找你的金库，走的是同样的公开节点。它从不询问 Atropyle 后端。',
    onchainTitle: 'X Layer 上的副本',
    onchain1: '从 X Layer 提供的本站副本完全没有后端：没有邮件提醒，没有索引，也没有我们的任何服务器能看到你。',
    contactTitle: '有疑问',
    contact1: '请在 GitHub 上提交 issue。不要在那里贴出私钥、助记词或邮箱地址。',
    contactLink: 'GitHub 上的 Atropyle',
  },
);
