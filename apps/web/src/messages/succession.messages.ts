import { defineMessages } from '@/i18n/core';

/**
 * The site's own succession (WOW Pick 5), in the footer of every page and on /proof/. Loaded with its lazy chunk,
 * and shown only once a chain read confirms the vault (src/succession/confirm.ts). `{vault}` is where the page puts
 * the vault's link. The DeWEB copy is the circuit (`self*`); the main site has a copy of it there (`copy*`). A space
 * where a line must not break is written U+00A0 itself, not through glue(), so this chunk carries no call per string.
 * `{erc}` is where the page puts "(ERC-6551)" in one unbreakable piece: a narrow footer broke it after the hyphen.
 */
export const messages = defineMessages(
  {
    selfLine: 'This site is circuit #{id} on ATRO.',
    copyLine: 'Its on-chain copy is circuit #{id} on ATRO.',
    vaultLine:
      "Atropyle vault {vault} will hand this circuit's NFT to an heir if the maintainer goes silent; whoever holds the circuit NFT controls the container {erc}.",
    verify: 'Verify',
    title: "This site's own succession",
    custody: "Until then the NFT stays in the maintainer's wallet: the vault holds an approval for it, not the NFT.",
    factName: 'Name',
    factContainer: 'Container',
    factVault: 'Vault',
    closing: 'Atropyle passes on tokens, and also TapeOut circuits, the containers they own and the sites inside them.',
  },
  {
    selfLine: 'Site này là circuit #{id} trên ATRO.',
    copyLine: 'Bản on-chain của site này là circuit #{id} trên ATRO.',
    vaultLine:
      'Vault Atropyle {vault} sẽ trao NFT của circuit này cho người thừa kế nếu người duy trì im lặng; ai giữ NFT của circuit thì điều khiển container {erc}.',
    verify: 'Kiểm chứng',
    title: 'Sự kế thừa của chính site này',
    custody:
      'Đến lúc đó NFT vẫn ở trong ví của người duy trì: vault chỉ giữ quyền chuyển nó (approval), không giữ NFT.',
    factName: 'Tên',
    factContainer: 'Container',
    factVault: 'Vault',
    closing:
      'Atropyle truyền lại token, và cả circuit TapeOut, các container chúng sở hữu và các site bên trong chúng.',
  },
  {
    selfLine: '本站就是 ATRO 上的 {id} 号电路。',
    copyLine: '它的链上副本是 ATRO 上的 {id} 号电路。',
    vaultLine:
      '如果维护者陷入沉默，Atropyle 金库 {vault} 会把这个电路的 NFT 交给一位继承人；谁持有这个电路 NFT，谁就掌控容器 {erc}。',
    verify: '验证',
    title: '本站自己的继承安排',
    custody: '在那之前，NFT 一直留在维护者的钱包里：金库持有的只是它的授权，而不是 NFT 本身。',
    factName: '名称',
    factContainer: '容器',
    factVault: '金库',
    closing: 'Atropyle 传承的不只是代币，还有 TapeOut 电路、电路拥有的容器，以及容器里的网站。',
  },
);
