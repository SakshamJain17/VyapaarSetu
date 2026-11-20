import {createApp} from './server/http.js';
const port=Number(process.env.PORT||4173);
const {server}=await createApp({dataFile:process.env.VYAPAAR_DATA_FILE});
server.listen(port,'127.0.0.1',()=>console.log(`VyapaarSetu: http://localhost:${port}\nStock monitor runs every 60 seconds while the server is running. Purchases require owner approval.`));
