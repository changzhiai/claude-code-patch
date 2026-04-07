/**
 * TungstenTool stub — internal Anthropic tool not included in the public source.
 * This stub satisfies the static import in tools.ts without breaking the build.
 * TungstenTool is only added to the tool list when USER_TYPE === 'ant', so it will
 * never actually be invoked in external environments.
 */
import { buildTool } from '../../Tool.js'
import { z } from 'zod/v4'

const inputSchema = z.object({
  query: z.string().optional(),
})

export const TungstenTool = buildTool({
  name: 'tungsten',
  maxResultSizeChars: 0,
  isEnabled: () => false,
  async description() {
    return 'Internal Anthropic tool (not available in this build)'
  },
  async prompt() {
    return ''
  },
  get inputSchema() {
    return inputSchema
  },
  async call() {
    throw new Error('TungstenTool is not available in this build')
  },
  async checkPermissions() {
    return { behavior: 'deny' as const, message: 'Not available' }
  },
  mapToolResultToToolResultBlockParam(_content: unknown, toolUseID: string) {
    return {
      tool_use_id: toolUseID,
      type: 'tool_result' as const,
      content: 'Not available',
    }
  },
  renderToolUseMessage() {
    return null
  },
  toAutoClassifierInput() {
    return ''
  },
  userFacingName() {
    return 'Tungsten'
  },
})
