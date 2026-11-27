import { getAgentByName, routeAgentRequest } from 'agents';
import { ClinicAgent } from './agents/ClinicAgent.ts';
import { RegistryAgent } from './agents/RegistryAgent.ts';
import { handleEdgeRequest } from './edgeCore.ts';
import { AdminHubHeadInjector, LockedTenantHeadInjector, parseSubdomainTenant } from './router.ts';
import type { Env } from './types.ts';

export {
  AdminHubHeadInjector,
  ClinicAgent,
  LockedTenantHeadInjector,
  RegistryAgent,
  handleEdgeRequest,
  parseSubdomainTenant,
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return handleEdgeRequest(request, env, {
      getAgentByName,
      routeAgentRequest,
    });
  },
};
