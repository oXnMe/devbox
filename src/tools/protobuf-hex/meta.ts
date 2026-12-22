import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'protobuf-hex',
  name: 'Protobuf 解码 & Hex 查看',
  nameEn: 'Protobuf Raw Decoder & Hex Viewer',
  description: '无需 .proto 定义直接解析 Protobuf Wire Format 字段树，并同步展示 16 字节经典 Hex Dump',
  category: 'encoding',
  tags: ['protobuf', 'proto', 'hex', 'hexdump', 'binary', 'grpc', 'wire'],
  keywords: ['Protobuf', 'gRPC', 'Wire Format', 'Hex Dump', '二进制查看'],
  icon: 'Binary',
}
