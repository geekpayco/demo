interface IBalanceCalculatorProps {
	(userBalance: { [key: string]: number }): number
}

const balanceCalculator: IBalanceCalculatorProps = (userBalance) =>
	Object.values(userBalance).reduce((result, nextCoin) => result + nextCoin, 0)

export default balanceCalculator
