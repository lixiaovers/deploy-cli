module.exports = {
    option: {
        dev: {
            name: '开发版',
            description: '用来本地调试',
            remoteDir: 'E:/nginx-1.24.0/nginx-1.24.0/html1', // 服务器项目目录,
            host: '10.179.37.153', // 服务器IP地址
            port: '22', // 端口
            username: 'Administrator', // 服务器用户名
            password: 'abc_123', // 服务器密码
            localDir: 'test', // 本地项目目录
            privateKey: './id_rsa' // 本地的私钥
        },
        prod: {
            name: '商用版',
            description: '用来发布',
            remoteDir: '', // 服务器项目目录,
            host: '', // 服务器IP地址
            port: '', // 端口
            username: '', // 服务器用户名
            password: '', // 服务器密码
            localDir: '' // 本地项目目录
        },
        seperator: true,
        test: {
            name: '测试版_停用',
            description: '用来发布',
            disabled: true,
            remoteDir: '', // 服务器项目目录,
            host: '', // 服务器IP地址
            port: '', // 端口
            username: '', // 服务器用户名
            password: '', // 服务器密码
            localDir: '' // 本地项目目录
        },
    }
}

