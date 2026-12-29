import arunachal from './arunachal.json' with { type: 'json' };
import darjeeling from './darjeeling.json' with { type: 'json' };
import goa from './goa.json' with { type: 'json' };
import himachal from './himachal.json' with { type: 'json' };
import kashmir from './kashmir.json' with { type: 'json' };
import kerala from './kerala.json' with { type: 'json' };

export const ALL_HUBS = [darjeeling, goa, himachal, kerala, arunachal, kashmir];

export const HUB_BY_ID = Object.fromEntries(ALL_HUBS.map((hub) => [hub.id, hub]));
