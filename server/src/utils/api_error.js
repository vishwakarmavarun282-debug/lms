class ApiError extends Error {
    constructor(
        statusCode,
        message = "Oops ! , Something went wrong here :(",
        errors = [],
        stack = ""
    ){
        super(message);
        this.statusCode = statusCode;
        this.message = message;
        this.data = null;
        this.message = message;
        this.success = false;
        this.errors = errors;

        if (stack) {
            this.stack = stack;

        } else {
            Error.captureStackTrace(this , this.constructor);
            // Called to generate a stack trace automatically.
        }

    }
}

export {ApiError};
// This allows to have a standard approach to send the response as well as the error.