import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'base-encode-ext',
  name: 'Base32 / Base58 / Base85 编解码',
  nameEn: 'Base32 / Base58 / Base85 Encoder',
  description: '支持 RFC 4648 Base32（TOTP 密钥常用）、Bitcoin Base58 与 Ascii85 (Base85) 编解码',
  category: 'encoding',
  tags: ['base32', 'base58', 'base85', 'ascii85', 'encode', 'decode', 'totp'],
  keywords: ['Base32', 'Base58', 'Base85', 'Ascii85', 'TOTP', 'Bitcoin'],
  icon: 'KeyRound',
}
