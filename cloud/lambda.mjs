import {createApi} from './api.mjs';
import {dynamoStore} from './dynamo.mjs';
export const handler=createApi(dynamoStore,{vaultKeyHash:process.env.VAULT_KEY_HASH,allowedOrigin:process.env.ALLOWED_ORIGIN,extensionOrigin:process.env.EXTENSION_ORIGIN||''});
