# Installation maintenance levels

Open **Administration → Maintenance**. Installation-wide read and write permissions remain unchanged.

- **Off** accepts new deployments, Rollouts and Drift checks.
- **Drain accepted work** refuses new work while accepted deployments, queued requests and open Rollouts can finish. Approve, resume or end Rollouts that need attention. Drift scheduling stays paused. Wait for **Ready for maintenance**, which means no Rollout remains open, before upgrading.
- **Pause progression** refuses new work and pauses Rollout progression and commands, including Rollout cancellation. Accepted deployments and queued requests still continue; pipeline controls and Runner results remain available. Pausing an unfinished drain withdraws unsent plugin dispatches and leaves open Rollouts open.

Every transition requires confirmation. Resuming accepts new work again; it does not upgrade or restart services. Drain is available only after the Data Plane exposes the level and Core confirms that the installed services and plugins support draining at the current revision. On older installations, the Console offers pause and resume through the existing `enabled` switch.

The readiness panel names the current maintenance level and lists unresolved effects, parked workflows or schedules, and open operations per plugin. Counts overlap and are not added together. A pause readiness result means accepted work has finished and plugins are paused; it does not establish that no Rollout remains open. A stale revision or a different level never establishes readiness for the current setting.
