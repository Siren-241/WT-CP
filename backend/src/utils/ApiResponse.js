class ApiResponse{
    constructor(
        statusCode,
        data,
        message = "success",
        extra = {}
    ){
        this.statusCode = statusCode
        this.data = data
        this.message = message
        this.success = statusCode < 400
        Object.assign(this, extra)
    }
}

export {ApiResponse}