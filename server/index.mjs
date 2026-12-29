import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js'
import {makeServer} from './lib/tools.mjs'
await makeServer().connect(new StdioServerTransport())
