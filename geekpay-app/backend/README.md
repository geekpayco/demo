# GeekPay Backend

Welcome to the GeekPay Backend project! This document serves as a guide to get you started with the project and understand the different components and processes involved.

## Key Technologies

-   Node.js
-   Express
-   Postgres
-   Mailgun
-   NEAR
-   Jest
-   AWS
-   GitLab CI
-   Docker
-   Yarn

## Project Setup

1.  Clone the project repository to your local system.
2.  Navigate to the project directory.
3.  Run the following command in the terminal to install the required dependencies:

Copy code

`yarn`

### Setting up local PostgresSQL

1.  Install PostgresSQL locally on your machine.
2.  Create a database using the PostgresSQL shell or a GUI client.
3.  Update the following lines in the `.env` file located in the root of the project with your local PostgresSQL credentials and save the file:

-   `POSTGRES_HOST`: The host name or IP address of the PostgresSQL server.
-   `POSTGRES_PORT`: The port number for the PostgresSQL server.
-   `POSTGRES_USER`: The username to use for connecting to the PostgresSQL server.
-   `POSTGRES_PASSWORD`: The password for the `POSTGRES_USER`.
-   `POSTGRES_DB`: The name of the database to connect to on the PostgresSQL server.

## Running the Project

1.  Run the following command in the terminal to push changes to the database:

perlCopy code

`yarn typeorm:migration:run`

2.  To run the project, use the following command in the terminal:

sqlCopy code

`yarn start`

## Database Management

TypeORM is used for database management. The following commands are available for managing the database:

-   `yarn typeorm:migration:run`: Runs migrations and pushes changes to the database.
-   `yarn typeorm:migration:revert`: Reverts changes to the database.
-   `yarn typeorm:migration:generate`: Generates new migration files.

## Testing

The project uses Jest for testing. The following commands are available for testing:

-   `yarn test`: Runs all tests.
-   `yarn test:watch`: Runs tests in watch mode.
-   `yarn test:cc`: Clears Jest cache.

## Linting

ESLint is used for linting the code. The following commands are available for linting:

-   `yarn lint`: Checks the code for linting errors.
-   `yarn lint:fix`: Fixes linting errors.

## Deployment

GeekPay Backend uses GitLab CI for deployment. Before making any changes to the codebase, create a new feature branch from the `develop` branch. Once the changes have been tested locally, the feature branch can be merged into the `develop` branch. The `develop` branch is deployed to the staging environment by manually triggering the pipeline. Once the `develop` branch is stable, it can be merged into the `main` branch. The `main` branch can then be deployed to the production environment by manually triggering the pipeline.
