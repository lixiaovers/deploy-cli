const node_ssh = require('node-ssh')
const ssh = new node_ssh()


ssh.connect({
    host: 'localhost',
    username: 'steel',
    privateKey: '/home/steel/.ssh/id_rsa'
})
