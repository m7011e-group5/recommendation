const Pool = require("pg").Pool;

const pool = new Pool({
    host:'postgres-service.db.svc.cluster.local',            
    user:'postgres' ,               
    password:'Password',   
    database:'recommendations_db',
    port: 5432   
                
});




module.exports = pool;