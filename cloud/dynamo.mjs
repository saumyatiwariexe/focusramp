import {DynamoDBClient,QueryCommand,PutItemCommand,DeleteItemCommand,BatchWriteItemCommand} from '@aws-sdk/client-dynamodb';
const client=new DynamoDBClient({});
const table=process.env.TABLE_NAME;
const pk={S:'vault'};
function decode(item){return {key:item.sk.S,revision:Number(item.revision.N),updatedAt:Number(item.updatedAt.N),payload:JSON.parse(item.payload.S)};}
async function all(limit=100){const items=[];let cursor;do{const result=await client.send(new QueryCommand({TableName:table,KeyConditionExpression:'pk = :pk',ExpressionAttributeValues:{':pk':pk},ConsistentRead:true,ExclusiveStartKey:cursor,Limit:30}));items.push(...(result.Items||[]));cursor=result.LastEvaluatedKey;if(items.length>limit)throw new Error('Vault document limit reached');}while(cursor);return items;}
export const dynamoStore={
 async list(){return (await all()).map(decode);},
 async put(key,payload,revision){const updatedAt=Date.now(),next=revision+1;try{await client.send(new PutItemCommand({TableName:table,Item:{pk,sk:{S:key},revision:{N:String(next)},updatedAt:{N:String(updatedAt)},payload:{S:JSON.stringify(payload)}},ConditionExpression:revision===0?'attribute_not_exists(pk)':'revision = :revision',ExpressionAttributeValues:revision===0?undefined:{':revision':{N:String(revision)}}}));return {revision:next,updatedAt};}catch(error){if(error.name==='ConditionalCheckFailedException')return null;throw error;}},
 async remove(key){await client.send(new DeleteItemCommand({TableName:table,Key:{pk,sk:{S:key}}}));},
 async clear(){for(const group of chunks(await all(Number.MAX_SAFE_INTEGER),25)){let pending={RequestItems:{[table]:group.map(item=>({DeleteRequest:{Key:{pk,sk:item.sk}}}))}};do{const result=await client.send(new BatchWriteItemCommand(pending));pending={RequestItems:result.UnprocessedItems||{}};if(Object.keys(pending.RequestItems).length)await new Promise(resolve=>setTimeout(resolve,250));}while(Object.keys(pending.RequestItems).length);}}
};
function* chunks(items,size){for(let i=0;i<items.length;i+=size)yield items.slice(i,i+size);}
