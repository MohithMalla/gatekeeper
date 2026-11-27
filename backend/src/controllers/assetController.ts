import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { dbStore } from '../services/dbStore.js';

export async function listAssets(req: AuthenticatedRequest, res: Response): Promise<void> {
  const assets = Array.from(dbStore.assets.values());

  // Attach live grant counts for each asset
  const now = dbStore.getNow();
  const enhancedAssets = assets.map((asset) => {
    const grantsForAsset = Array.from(dbStore.grants.values()).filter(
      (g) => g.asset_id === asset.id
    );
    const activeGrants = grantsForAsset.filter(
      (g) => g.status === 'ACTIVE' && !g.revoked
    );
    const scheduledGrants = grantsForAsset.filter(
      (g) => g.status === 'SCHEDULED'
    );
    const pendingRequests = Array.from(dbStore.requests.values()).filter(
      (r) => r.asset_id === asset.id && (r.status === 'PENDING' || r.status === 'WAITING_FOR_SECOND_APPROVAL')
    );

    return {
      ...asset,
      stats: {
        activeGrantsCount: activeGrants.length,
        scheduledGrantsCount: scheduledGrants.length,
        pendingRequestsCount: pendingRequests.length,
      },
    };
  });

  res.json({
    success: true,
    assets: enhancedAssets,
  });
}

export async function getAssetById(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { id } = req.params;
  const asset = dbStore.assets.get(id);

  if (!asset) {
    res.status(404).json({ success: false, error: 'Asset not found' });
    return;
  }

  res.json({
    success: true,
    asset,
  });
}
